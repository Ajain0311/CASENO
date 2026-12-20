import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface NeonRunnerConfig extends TickConfigBase {
  startSpeed: number;
  maxSpeed: number;
  speedRampPerSecond: number;
  lives: number;
  magnetChancePct: number;
}

export const NEON_RUNNER_W = 360;
export const NEON_RUNNER_H = 600;
/** a: 0 left, 1 right, 2 jump, 3 slide. */
export const NEON_RUNNER_ACTION = { left: 0, right: 1, jump: 2, slide: 3 } as const;
export const NEON_RUNNER_JUMP_V = 540;
export const NEON_RUNNER_GRAVITY = 2000;
export const NEON_RUNNER_SLIDE_MS = 640;
/** Height the runner must clear to pass over a low hurdle. */
export const NEON_RUNNER_HURDLE_CLEAR = 30;
const LANE_RATE = 10; // lanes per second
const INVULN_MS = 1400;
const MAGNET_MS = 7000;

export type NeonRunnerObstacleKind = 'low' | 'high' | 'block';

export interface NeonRunnerObstacle {
  id: number;
  lane: number;
  /** Distance ahead of the runner (world units); length along the track. */
  z: number;
  len: number;
  kind: NeonRunnerObstacleKind;
  hit: boolean;
}

export interface NeonRunnerCoin {
  id: number;
  lane: number;
  z: number;
  h: number;
  taken: boolean;
  magnet?: boolean;
}

/** Three-lane neon runner: dodge, jump and slide through seeded obstacle rows while the pace climbs. */
export class NeonRunnerSim extends TickSimBase {
  lane = 1;
  laneF = 1;
  height = 0;
  vz = 0;
  slideUntil = -1;
  speed: number;
  dist = 0;
  lives: number;
  hurtUntil = -1;
  magnetUntil = -1;
  coins = 0;
  hits = 0;
  rows = 0;
  obstacles: NeonRunnerObstacle[] = [];
  pickups: NeonRunnerCoin[] = [];
  readonly meter = new ArcadeInputMeter();
  private nextId = 1;
  private nextRowZ = 700;
  private distPoints = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: NeonRunnerConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:neon-runner`);
    this.speed = cfg.startSpeed;
    this.lives = cfg.lives;
    // opening coin trail in the middle lane
    for (let i = 0; i < 8; i += 1) this.pickups.push({ id: this.nextId++, lane: 1, z: 160 + i * 50, h: 0, taken: false });
    while (this.nextRowZ < 2400) this.spawnRow();
  }

  /** 0 → 1 over the first ~100 s. */
  difficulty(): number {
    return Math.min(1, this.elapsedMs / 100_000);
  }

  sliding(): boolean {
    return this.elapsedMs < this.slideUntil;
  }

  grounded(): boolean {
    return this.height <= 0 && this.vz <= 0;
  }

  private obstacle(lane: number, z: number, kind: NeonRunnerObstacleKind): void {
    const len = kind === 'block' ? 60 + Math.floor(this.rng() * 3) * 40 : kind === 'high' ? 24 : 18;
    this.obstacles.push({ id: this.nextId++, lane, z, len, kind, hit: false });
  }

  private coinTrail(lane: number, z: number, n: number, arc: boolean): void {
    for (let i = 0; i < n; i += 1) {
      const h = arc ? Math.round(60 * (1 - ((i - (n - 1) / 2) / ((n + 1) / 2)) ** 2)) : 0;
      this.pickups.push({ id: this.nextId++, lane, z: z + i * 44, h, taken: false });
    }
  }

  private spawnRow(): void {
    const k = this.difficulty();
    const z = this.nextRowZ;
    const roll = this.rng();
    const free = Math.floor(this.rng() * 3);
    let coinLane = free;
    let arc = false;
    if (roll < 0.22 - 0.08 * k) {
      // one block
      const b = Math.floor(this.rng() * 3);
      this.obstacle(b, z, 'block');
      coinLane = (b + 1 + Math.floor(this.rng() * 2)) % 3;
    } else if (roll < 0.44) {
      // two blocks, one free lane
      for (let l = 0; l < 3; l += 1) if (l !== free) this.obstacle(l, z, 'block');
    } else if (roll < 0.58) {
      for (let l = 0; l < 3; l += 1) this.obstacle(l, z, 'low');
      arc = true;
      coinLane = free;
    } else if (roll < 0.72) {
      for (let l = 0; l < 3; l += 1) this.obstacle(l, z, 'high');
    } else if (roll < 0.86 + 0.06 * k) {
      // mixed: each lane has a different answer
      const kinds: NeonRunnerObstacleKind[] = ['block', 'low', 'high'];
      for (let l = 0; l < 3; l += 1) this.obstacle(l, z, kinds[(l + free) % 3]!);
      coinLane = (free + 1) % 3;
      arc = true;
    } else {
      // low hurdles in two lanes plus a block
      this.obstacle(free, z, 'block');
      this.obstacle((free + 1) % 3, z, 'low');
      this.obstacle((free + 2) % 3, z, 'low');
      coinLane = (free + 1) % 3;
      arc = true;
    }
    this.rows += 1;
    if (arc) this.coinTrail(coinLane, z - 88, 5, true);
    else this.coinTrail(coinLane, z + 90, 4 + Math.floor(this.rng() * 4), false);
    if (this.rng() * 100 < this.cfg.magnetChancePct) {
      this.pickups.push({ id: this.nextId++, lane: Math.floor(this.rng() * 3), z: z + 200, h: 0, taken: false, magnet: true });
    }
    // gap to the next row scales with speed so there is always time to react
    const sp = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + this.cfg.speedRampPerSecond * (this.elapsedMs / 1000 + z / this.speed));
    this.nextRowZ = z + Math.round(sp * (1.15 - 0.35 * k) + this.rng() * sp * 0.45);
  }

  input(a: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over) return;
    if (a === 0 && this.lane > 0) {
      this.lane -= 1;
      this.emit('lane', this.lane);
    } else if (a === 1 && this.lane < 2) {
      this.lane += 1;
      this.emit('lane', this.lane);
    } else if (a === 2 && this.grounded()) {
      this.vz = NEON_RUNNER_JUMP_V;
      this.slideUntil = -1;
      this.emit('jump', this.lane);
    } else if (a === 3) {
      if (!this.grounded()) this.vz = -NEON_RUNNER_JUMP_V * 1.4; // fast drop into a slide
      if (!this.sliding()) this.emit('slide', this.lane);
      this.slideUntil = this.elapsedMs + NEON_RUNNER_SLIDE_MS;
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    this.speed = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + (this.cfg.speedRampPerSecond * this.elapsedMs) / 1000);
    const dz = this.speed * dt;
    this.dist += dz;
    this.nextRowZ -= dz;
    for (const o of this.obstacles) o.z -= dz;
    for (const c of this.pickups) c.z -= dz;
    while (this.obstacles.length && this.obstacles[0]!.z + this.obstacles[0]!.len < -60) this.obstacles.shift();
    while (this.pickups.length && this.pickups[0]!.z < -60) this.pickups.shift();
    while (this.nextRowZ < 2400) this.spawnRow();

    // lateral glide toward the chosen lane
    const step = LANE_RATE * dt;
    if (Math.abs(this.lane - this.laneF) <= step) this.laneF = this.lane;
    else this.laneF += Math.sign(this.lane - this.laneF) * step;

    // vertical
    if (this.height > 0 || this.vz > 0) {
      this.vz -= NEON_RUNNER_GRAVITY * dt;
      this.height += this.vz * dt;
      if (this.height <= 0) {
        this.height = 0;
        this.vz = 0;
        this.emit('land', this.lane);
      }
    }

    const dp = Math.floor(this.dist / 25);
    if (dp > this.distPoints) {
      this.score += dp - this.distPoints;
      this.distPoints = dp;
    }

    // pickups
    const magnet = this.elapsedMs < this.magnetUntil;
    for (const c of this.pickups) {
      if (c.taken || c.z > 24 || c.z < -24) continue;
      const laneOk = Math.abs(c.lane - this.laneF) < 0.5 || (magnet && !c.magnet);
      if (!laneOk || Math.abs(c.h - this.height) > 46) continue;
      c.taken = true;
      if (c.magnet) {
        this.magnetUntil = this.elapsedMs + MAGNET_MS;
        this.emit('magnet', c.lane);
      } else {
        this.coins += 1;
        this.score += 5;
        this.emit('coin', c.lane, c.h, 5);
      }
    }

    // obstacles
    if (this.elapsedMs < this.hurtUntil) return;
    for (const o of this.obstacles) {
      if (o.hit || o.z > 12 || o.z + o.len < -12) continue;
      if (Math.abs(o.lane - this.laneF) >= 0.55) continue;
      const clear =
        (o.kind === 'low' && this.height >= NEON_RUNNER_HURDLE_CLEAR) || (o.kind === 'high' && this.sliding() && this.height < 20);
      if (clear) continue;
      o.hit = true;
      this.hits += 1;
      this.lives -= 1;
      this.hurtUntil = this.elapsedMs + INVULN_MS;
      this.emit('hit', o.lane, 0, this.lives, o.kind);
      if (this.lives <= 0) this.end();
      return;
    }
  }

  summary(): Record<string, unknown> {
    return { distance: Math.round(this.dist), coins: this.coins, hits: this.hits };
  }
}

// ---------------- reference bot (verification only) ----------------

function neonRunnerLaneThreat(sim: NeonRunnerSim, lane: number, horizon: number): NeonRunnerObstacle | null {
  let best: NeonRunnerObstacle | null = null;
  for (const o of sim.obstacles) {
    if (o.lane !== lane || o.hit || o.z + o.len < -10 || o.z > horizon) continue;
    if (!best || o.z < best.z) best = o;
  }
  return best;
}

function neonRunnerBot(sim: NeonRunnerSim, rng: () => number): [number] | null {
  if (sim.over || !sim.meter.room(sim.elapsedMs) || sim.elapsedMs - sim.meter.last() < 120) return null;
  if (rng() < 0.3) return null; // reaction lag
  const horizon = sim.speed * 0.75;
  const here = neonRunnerLaneThreat(sim, sim.lane, horizon);
  if (here) {
    const t = here.z / sim.speed;
    if (here.kind === 'block' || (rng() < 0.12 && t < 0.45)) {
      // pick the neighbouring lane with the farthest (or no) threat
      let bestLane = -1;
      let bestZ = -Infinity;
      for (const l of [sim.lane - 1, sim.lane + 1]) {
        if (l < 0 || l > 2) continue;
        const th = neonRunnerLaneThreat(sim, l, horizon * 1.5);
        const z = th ? (th.kind === 'block' ? th.z : th.z + 300) : 10_000;
        if (z > bestZ) {
          bestZ = z;
          bestLane = l;
        }
      }
      if (bestLane >= 0 && (here.kind === 'block' || bestZ > 400)) return [bestLane < sim.lane ? 0 : 1];
      if (here.kind === 'block') return null;
    }
    if (here.kind === 'low' && sim.grounded() && t < 0.22 + rng() * 0.12 && t > 0.04) return [2];
    if (here.kind === 'high' && !sim.sliding() && t < 0.32 + rng() * 0.12) return [3];
    return null;
  }
  // nothing ahead: drift toward a coin trail
  if (rng() < 0.2) {
    for (const c of sim.pickups) {
      if (c.taken || c.z < 20 || c.z > horizon) continue;
      if (c.lane !== sim.lane && !neonRunnerLaneThreat(sim, c.lane, horizon)) return [c.lane < sim.lane ? 0 : 1];
      break;
    }
  }
  return null;
}

export const NEON_RUNNER = defineTickGame<NeonRunnerConfig, NeonRunnerSim>({
  meta: {
    id: 'neon-runner',
    name: 'Neon Runner',
    category: 'arcade',
    description:
      'Sprint down a glowing three-lane synth highway. Switch lanes around walls, leap hurdles, slide under laser bars and sweep up coin trails while the pace keeps climbing.',
    instructions:
      'Swipe or use the arrow keys: left/right to change lanes, up to jump, down to slide. You score 1 point per metre run and 5 per coin; magnets pull in coins from every lane for a few seconds. Walls must be dodged, hurdles jumped and bars slid under. Each crash costs a life.',
    controls: 'Swipe, arrow keys or WASD (up = jump, down = slide).',
    displayOrder: 14,
    engineVersion: '1.0.0',
    width: NEON_RUNNER_W,
    height: NEON_RUNNER_H,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [6721, 6866, 6944, 7070],
    params: {
      startSpeed: { kind: 'int', min: 220, max: 420, def: 300, label: 'Starting speed (units/s)' },
      maxSpeed: { kind: 'int', min: 400, max: 800, def: 620, label: 'Top speed (units/s)' },
      speedRampPerSecond: { kind: 'num', min: 0, max: 6, def: 3, label: 'Speed gain per second' },
      lives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
      magnetChancePct: { kind: 'int', min: 0, max: 30, def: 10, label: 'Magnet chance per row (%)' },
    },
  },
  create: (seed, cfg) => new NeonRunnerSim(seed, cfg),
  bot: neonRunnerBot,
});
