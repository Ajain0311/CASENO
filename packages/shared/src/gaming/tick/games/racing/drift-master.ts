import { detCos, detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface DriftMasterConfig extends TickConfigBase {
  topSpeed: number;
  acceleration: number;
  grip: number;
  turnRate: number;
  trackWidth: number;
}

/** Heading is an integer index into these tables (512 steps per full turn). */
export const DRIFT_MASTER_HEADINGS = 512;
const HX: number[] = [];
const HY: number[] = [];
for (let i = 0; i < DRIFT_MASTER_HEADINGS; i += 1) {
  const a = (i * 2 * Math.PI) / DRIFT_MASTER_HEADINGS;
  HX.push(detCos(a));
  HY.push(detSin(a));
}
export const driftMasterHeadingVec = (h: number): [number, number] => [HX[h]!, HY[h]!];

/** View is 640x360; the circuit lives in a larger world the camera follows. */
export const DRIFT_MASTER_VIEW = { w: 640, h: 360, carR: 10 } as const;
/** a: 1 = steer state x (0 left, 1 straight, 2 right). */
export const DRIFT_MASTER_ACTIONS = { steer: 1 } as const;

/**
 * Top-down drift circuit. The track is a seeded, smoothed star-shaped loop. The car accelerates
 * by itself; holding a direction turns the nose and, at speed, breaks traction into a drift.
 * Drift points build up in a chain that is banked when the slide ends cleanly; barriers wipe it.
 */
export class DriftMasterSim extends TickSimBase {
  /** Closed centre line. */
  px: number[] = [];
  py: number[] = [];
  /** Cumulative length at each point. */
  cum: number[] = [];
  length = 0;
  halfW: number;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  heading = 0;
  steer = 0;
  lastSteerMs = -1000;
  seg = 0;
  /** Arc position along the lap and distance from the centre line. */
  s = 0;
  off = 0;
  laps = 0;
  lapStartMs = 0;
  bestLapMs = 0;
  checkpoint = false;
  chain = 0;
  chainIdleMs = 0;
  drifting = false;
  driftAngle = 0;
  bonus = 0;
  bumps = 0;
  bestChain = 0;
  progress = 0;
  lastBumpMs = -1000;
  private lastS = 0;

  constructor(seed: string, private readonly cfg: DriftMasterConfig) {
    super(cfg.sessionDurationSeconds);
    this.halfW = cfg.trackWidth / 2;
    const rng = createSeededRng(`${seed}:drift-master`);
    const n = 9;
    const cx: number[] = [];
    const cy: number[] = [];
    for (let k = 0; k < n; k += 1) {
      const a = (k * 2 * Math.PI) / n + (rng() - 0.5) * 0.35;
      const r = 0.62 + rng() * 0.45;
      cx.push(detCos(a) * 760 * r);
      cy.push(detSin(a) * 500 * r);
    }
    // Catmull-Rom subdivision into a smooth loop.
    const sub = 14;
    for (let k = 0; k < n; k += 1) {
      const p0 = (k - 1 + n) % n;
      const p1 = k;
      const p2 = (k + 1) % n;
      const p3 = (k + 2) % n;
      for (let j = 0; j < sub; j += 1) {
        const t = j / sub;
        const t2 = t * t;
        const t3 = t2 * t;
        const f = (a: number[]) =>
          0.5 * (2 * a[p1]! + (-a[p0]! + a[p2]!) * t + (2 * a[p0]! - 5 * a[p1]! + 4 * a[p2]! - a[p3]!) * t2 + (-a[p0]! + 3 * a[p1]! - 3 * a[p2]! + a[p3]!) * t3);
        this.px.push(f(cx));
        this.py.push(f(cy));
      }
    }
    let L = 0;
    for (let i = 0; i < this.px.length; i += 1) {
      this.cum.push(L);
      const j = (i + 1) % this.px.length;
      const dx = this.px[j]! - this.px[i]!;
      const dy = this.py[j]! - this.py[i]!;
      L += Math.sqrt(dx * dx + dy * dy);
    }
    this.length = L;
    // Start on the centre line facing along the track (nearest heading index).
    this.x = this.px[0]!;
    this.y = this.py[0]!;
    const dx = this.px[1]! - this.px[0]!;
    const dy = this.py[1]! - this.py[0]!;
    let best = -2;
    for (let h = 0; h < DRIFT_MASTER_HEADINGS; h += 1) {
      const d = HX[h]! * dx + HY[h]! * dy;
      if (d > best) {
        best = d;
        this.heading = h;
      }
    }
  }

  get speed(): number {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  }

  /** Point on the centre line at arc position s (wraps). */
  pointAt(s: number): [number, number] {
    const n = this.px.length;
    let sw = s % this.length;
    if (sw < 0) sw += this.length;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.cum[mid]! <= sw) lo = mid;
      else hi = mid - 1;
    }
    const j = (lo + 1) % n;
    const segLen = (j === 0 ? this.length : this.cum[j]!) - this.cum[lo]!;
    const t = segLen > 0 ? (sw - this.cum[lo]!) / segLen : 0;
    return [this.px[lo]! + (this.px[j]! - this.px[lo]!) * t, this.py[lo]! + (this.py[j]! - this.py[lo]!) * t];
  }

  input(a: number, x: number): void {
    if (this.over || a !== 1) return;
    const s = Math.max(0, Math.min(2, Math.floor(x))) - 1;
    if (s !== this.steer) {
      this.steer = s;
      this.lastSteerMs = this.elapsedMs;
    }
  }

  /** Project the car onto the nearest centre-line segment near the last known one. */
  private locate(): void {
    const n = this.px.length;
    let bestD = 1e18;
    let bestSeg = this.seg;
    let bestT = 0;
    for (let k = -6; k <= 6; k += 1) {
      const i = (this.seg + k + n) % n;
      const j = (i + 1) % n;
      const ax = this.px[i]!;
      const ay = this.py[i]!;
      const dx = this.px[j]! - ax;
      const dy = this.py[j]! - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((this.x - ax) * dx + (this.y - ay) * dy) / l2));
      const qx = ax + dx * t - this.x;
      const qy = ay + dy * t - this.y;
      const d = qx * qx + qy * qy;
      if (d < bestD) {
        bestD = d;
        bestSeg = i;
        bestT = t;
      }
    }
    this.seg = bestSeg;
    const j = (bestSeg + 1) % n;
    const segLen = (j === 0 ? this.length : this.cum[j]!) - this.cum[bestSeg]!;
    this.s = this.cum[bestSeg]! + segLen * bestT;
    this.off = Math.sqrt(bestD);
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const turn = this.speed > 40 ? this.cfg.turnRate : 1;
    if (this.steer !== 0) this.heading = (this.heading + this.steer * turn + DRIFT_MASTER_HEADINGS) % DRIFT_MASTER_HEADINGS;
    const hx = HX[this.heading]!;
    const hy = HY[this.heading]!;
    let fwd = this.vx * hx + this.vy * hy;
    let lat = -this.vx * hy + this.vy * hx;
    fwd = Math.min(this.cfg.topSpeed, fwd + this.cfg.acceleration * dt);
    if (fwd < 0) fwd = Math.min(0, fwd + 400 * dt);
    // Turning hard at speed breaks traction: much less lateral grip -> the car slides.
    const fast = Math.min(1, Math.max(0, (fwd - 120) / (this.cfg.topSpeed - 120)));
    const grip = this.steer !== 0 ? this.cfg.grip * (1 - 0.72 * fast) : this.cfg.grip;
    lat *= Math.max(0, 1 - grip * dt);
    // Sliding scrubs a little forward speed.
    fwd -= Math.abs(lat) * 0.25 * dt;
    this.vx = hx * fwd - hy * lat;
    this.vy = hy * fwd + hx * lat;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.locate();
    const sp = this.speed;
    this.driftAngle = sp > 1 ? Math.abs(lat) / sp : 0;

    // Barrier contact.
    const lim = this.halfW - DRIFT_MASTER_VIEW.carR;
    if (this.off > lim) {
      const [cx, cy] = this.pointAt(this.s);
      const k = lim / Math.max(1, this.off);
      this.x = cx + (this.x - cx) * k;
      this.y = cy + (this.y - cy) * k;
      // Kill the outward velocity; a fresh impact (not continued scraping) also costs speed.
      const nx = (this.x - cx) / Math.max(1, lim);
      const ny = (this.y - cy) / Math.max(1, lim);
      const out = this.vx * nx + this.vy * ny;
      if (out > 0) {
        this.vx -= nx * out;
        this.vy -= ny * out;
      }
      if (this.elapsedMs - this.lastBumpMs > 500) {
        this.vx *= 0.55;
        this.vy *= 0.55;
        this.bumps += 1;
        this.emit('bump', this.x, this.y);
      }
      this.lastBumpMs = this.elapsedMs;
      if (this.chain >= 1) this.emit('lost', this.x, this.y, Math.floor(this.chain));
      this.chain = 0;
      this.drifting = false;
      this.locate();
    }

    // Drift chain.
    const sliding = this.driftAngle > 0.2 && sp > 140;
    if (sliding) {
      if (!this.drifting) this.emit('driftStart', this.x, this.y);
      this.drifting = true;
      this.chainIdleMs = 0;
      const line = this.off < this.halfW * 0.4 ? 2 : 1;
      this.chain += this.driftAngle * sp * dt * 0.3 * line;
    } else if (this.drifting) {
      this.chainIdleMs += ms;
      if (this.chainIdleMs >= 260) {
        const pts = Math.floor(this.chain);
        if (pts > 0) {
          this.bonus += pts;
          this.bestChain = Math.max(this.bestChain, pts);
          this.emit('drift', this.x, this.y, pts);
        }
        this.chain = 0;
        this.drifting = false;
      }
    }

    // Lap progress (forward only).
    const ds = this.s - this.lastS;
    const wrapped = ds < -this.length / 2;
    const back = ds > this.length / 2;
    const fwdDs = wrapped ? ds + this.length : back ? ds - this.length : ds;
    if (fwdDs > 0) this.progress += fwdDs;
    if (this.s > this.length * 0.45 && this.s < this.length * 0.6) this.checkpoint = true;
    if (wrapped && this.checkpoint) {
      this.laps += 1;
      this.checkpoint = false;
      const lapMs = this.elapsedMs - this.lapStartMs;
      this.lapStartMs = this.elapsedMs;
      if (this.bestLapMs === 0 || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
      const pts = 150 + Math.max(0, Math.floor((30000 - lapMs) / 100));
      this.bonus += pts;
      this.emit('lap', this.x, this.y, pts, `LAP ${this.laps}`);
    }
    this.lastS = this.s;
    this.score = Math.floor(this.progress / 20) + this.bonus;
  }

  protected override onTimeUp(): void {
    const pts = Math.floor(this.chain);
    if (pts > 0) {
      this.bonus += pts;
      this.score = Math.floor(this.progress / 20) + this.bonus;
    }
  }

  summary(): Record<string, unknown> {
    return { laps: this.laps, bestLapMs: this.bestLapMs, bestDrift: this.bestChain, bumps: this.bumps, distance: Math.floor(this.progress / 20) };
  }
}

export const DRIFT_MASTER = defineTickGame<DriftMasterConfig, DriftMasterSim>({
  meta: {
    id: 'drift-master',
    name: 'Drift Master',
    category: 'racing',
    description:
      'Throw a tiny rally car sideways around a twisting circuit. Hold the turn to break traction, link long slides on the racing line and bank the drift chain before you kiss the wall.',
    instructions:
      'The car accelerates by itself. Hold left or right (keys, A/D or the on-screen arrows) to turn; at speed the tail slides out into a drift. Drift points grow while you slide (double on the centre racing line) and are banked when the slide ends — hitting a barrier loses the unbanked chain and slows you. Every lap adds a bonus, more for fast laps.',
    controls: 'Hold Left/Right (A/D) or the on-screen arrows to steer.',
    displayOrder: 44,
    engineVersion: '1.0.0',
    width: 640,
    height: 360,
    inputBounds: { aMax: 1, xMax: 2, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [8743, 9048, 10077, 10563],
    params: {
      topSpeed: { kind: 'int', min: 220, max: 480, def: 340, label: 'Top speed (px/s)' },
      acceleration: { kind: 'int', min: 120, max: 500, def: 260, label: 'Acceleration' },
      grip: { kind: 'num', min: 2, max: 10, def: 5.5, label: 'Tyre grip' },
      turnRate: { kind: 'int', min: 2, max: 5, def: 3, label: 'Steering rate (heading steps)' },
      trackWidth: { kind: 'int', min: 100, max: 180, def: 136, label: 'Track width (px)' },
    },
  },
  create: (seed, cfg) => new DriftMasterSim(seed, cfg),
  bot: (sim, rng) => {
    // Follows a look-ahead point on the centre line; holds turns long enough to slide.
    if (sim.elapsedMs - sim.lastSteerMs < 100 || rng() < 0.05) return null;
    const [tx, ty] = sim.pointAt(sim.s + 70 + sim.speed * 0.3);
    const dx = tx - sim.x;
    const dy = ty - sim.y;
    const [hx, hy] = driftMasterHeadingVec(sim.heading);
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const cross = (hx * dy - hy * dx) / len;
    const dot = (hx * dx + hy * dy) / len;
    const th = 0.08 + rng() * 0.08;
    let want = cross > th ? 1 : cross < -th ? -1 : 0;
    if (dot < 0) want = cross >= 0 ? 1 : -1;
    return want !== sim.steer ? [1, want + 1] : null;
  },
});
