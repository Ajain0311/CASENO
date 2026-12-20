import { detCos, detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsBounceOffSegment, sportsClamp, sportsNoise, type SportsBody } from './physics.js';

export interface MiniGolfConfig extends TickConfigBase {
  holes: number;
  maxPower: number;
  friction: number;
  slopeForce: number;
}

export const GOLF_W = 420;
export const GOLF_H = 640;
export const GOLF_BALL_R = 6;
export const GOLF_CUP_R = 11;
export const GOLF_DRAG_OFFSET = 300;
export const GOLF_MAX_DRAG = 150;

export interface GolfRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface GolfSlope extends GolfRect {
  ax: number;
  ay: number;
}
export interface GolfHole {
  name: string;
  par: number;
  /** Closed outline of the green. */
  outline: [number, number][];
  /** Extra wall segments (bumpers). */
  walls: [number, number, number, number][];
  water: GolfRect[];
  /** Slope direction (unit-ish); strength comes from the config. */
  slopes: GolfSlope[];
  tees: [number, number][];
  cups: [number, number][];
  /** Rotating blade: centre, half length, angular speed (rad/s). */
  blade?: { x: number; y: number; half: number; speed: number };
}

const rectWalls = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number][] => [
  [x0, y0, x1, y0],
  [x1, y0, x1, y1],
  [x1, y1, x0, y1],
  [x0, y1, x0, y0],
];

export const GOLF_HOLES: GolfHole[] = [
  {
    name: 'Straightaway',
    par: 2,
    outline: [[110, 90], [310, 90], [310, 600], [110, 600]],
    walls: rectWalls(186, 330, 234, 348),
    water: [],
    slopes: [],
    tees: [[210, 560], [170, 560], [250, 560]],
    cups: [[210, 140], [175, 145], [245, 150]],
  },
  {
    name: 'Dogleg',
    par: 3,
    outline: [[60, 90], [370, 90], [370, 250], [200, 250], [200, 600], [60, 600]],
    walls: [[130, 170, 160, 200]],
    water: [],
    slopes: [],
    tees: [[130, 560], [100, 560], [160, 565]],
    cups: [[320, 150], [330, 205], [290, 130]],
  },
  {
    name: 'The Bridge',
    par: 3,
    outline: [[60, 90], [360, 90], [360, 600], [60, 600]],
    walls: [[170, 300, 170, 380], [250, 300, 250, 380]],
    water: [{ x0: 60, y0: 300, x1: 168, y1: 380 }, { x0: 252, y0: 300, x1: 360, y1: 380 }],
    slopes: [],
    tees: [[210, 560], [130, 555], [290, 555]],
    cups: [[210, 150], [120, 150], [300, 160]],
  },
  {
    name: 'Switchback Slopes',
    par: 3,
    outline: [[60, 90], [360, 90], [360, 600], [60, 600]],
    walls: [],
    water: [],
    slopes: [
      { x0: 60, y0: 380, x1: 360, y1: 460, ax: 1, ay: 0 },
      { x0: 60, y0: 200, x1: 360, y1: 280, ax: -1, ay: 0 },
    ],
    tees: [[210, 570], [150, 570], [270, 570]],
    cups: [[210, 140], [130, 140], [290, 145]],
  },
  {
    name: 'Windmill Gate',
    par: 3,
    outline: [[90, 90], [330, 90], [330, 600], [90, 600]],
    walls: [[90, 330, 182, 330], [238, 330, 330, 330]],
    water: [],
    slopes: [],
    tees: [[210, 560], [160, 560], [260, 560]],
    cups: [[210, 140], [150, 150], [270, 150]],
    blade: { x: 210, y: 330, half: 36, speed: 1.7 },
  },
  {
    name: 'Zig-Zag Lagoon',
    par: 4,
    outline: [[40, 80], [380, 80], [380, 610], [40, 610]],
    walls: [],
    water: [{ x0: 40, y0: 260, x1: 296, y1: 330 }, { x0: 124, y0: 420, x1: 380, y1: 480 }],
    slopes: [{ x0: 300, y0: 120, x1: 380, y1: 250, ax: 0, ay: 1 }],
    tees: [[330, 570], [300, 575], [350, 560]],
    cups: [[120, 150], [200, 140], [90, 200]],
  },
];

export interface GolfBall extends SportsBody {
  moving: boolean;
}

type Phase = 'aim' | 'rolling' | 'holed' | 'transition';

const inRect = (r: GolfRect, x: number, y: number) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

/** Top-down mini golf: walls, slopes, water and a windmill; strokes against par. */
export class MiniGolfSim extends TickSimBase {
  phase: Phase = 'aim';
  holeIdx = 0;
  hole: GolfHole = GOLF_HOLES[0]!;
  tee = { x: 0, y: 0 };
  cup = { x: 0, y: 0 };
  ball: GolfBall = { x: 0, y: 0, vx: 0, vy: 0, r: GOLF_BALL_R, moving: false };
  strokes = 0;
  totalStrokes = 0;
  parTotal = 0;
  aces = 0;
  splashes = 0;
  phaseMs = 0;
  /** Per-hole results (strokes) for the card. */
  card: number[] = [];
  private lastRest = { x: 0, y: 0 };
  private order: number[] = [];
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: MiniGolfConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:mini-golf`);
    this.order = GOLF_HOLES.map((_, i) => i).slice(0, Math.min(GOLF_HOLES.length, cfg.holes));
    this.loadHole();
  }

  get holeCount(): number {
    return this.order.length;
  }

  maxStrokes(): number {
    return this.hole.par + 3;
  }

  private loadHole(): void {
    this.hole = GOLF_HOLES[this.order[this.holeIdx]!]!;
    const t = this.hole.tees[Math.floor(this.rng() * this.hole.tees.length)]!;
    const c = this.hole.cups[Math.floor(this.rng() * this.hole.cups.length)]!;
    this.tee = { x: t[0], y: t[1] };
    this.cup = { x: c[0], y: c[1] };
    this.ball = { x: t[0], y: t[1], vx: 0, vy: 0, r: GOLF_BALL_R, moving: false };
    this.lastRest = { x: t[0], y: t[1] };
    this.strokes = 0;
    this.phase = 'aim';
    this.phaseMs = 0;
    this.emit('hole', this.holeIdx + 1, 0, this.hole.par, this.hole.name);
  }

  /** Blade end points at a given sim time. */
  bladeAt(atMs: number): [number, number, number, number] | null {
    const b = this.hole.blade;
    if (!b) return null;
    const a = (atMs / 1000) * b.speed;
    const dx = detCos(a) * b.half;
    const dy = detSin(a) * b.half;
    return [b.x - dx, b.y - dy, b.x + dx, b.y + dy];
  }

  velocityFromDrag(dx: number, dy: number): { vx: number; vy: number } {
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-6) return { vx: 0, vy: 0 };
    const p = Math.min(len, GOLF_MAX_DRAG) / GOLF_MAX_DRAG;
    // Putt goes opposite to the pull-back.
    return { vx: (-dx / len) * p * this.cfg.maxPower, vy: (-dy / len) * p * this.cfg.maxPower };
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 1 || this.phase !== 'aim') return;
    const dx = x - GOLF_DRAG_OFFSET;
    const dy = y - GOLF_DRAG_OFFSET;
    if (dx * dx + dy * dy < 12 * 12) return;
    const v = this.velocityFromDrag(dx, dy);
    this.lastRest = { x: this.ball.x, y: this.ball.y };
    this.ball.vx = v.vx;
    this.ball.vy = v.vy;
    this.ball.moving = true;
    this.strokes += 1;
    this.totalStrokes += 1;
    this.phase = 'rolling';
    this.phaseMs = 0;
    this.emit('putt', this.ball.x, this.ball.y, Math.round(Math.sqrt(v.vx * v.vx + v.vy * v.vy)));
  }

  /**
   * Advances one ball by `ms` on the current hole starting at sim time `atMs`. Pure apart from
   * the ball it is given (also used by the reference bot to evaluate putts).
   * Returns 'sunk' | 'water' | 'stop' | 'roll'.
   */
  advanceBall(b: GolfBall, ms: number, atMs: number, events: boolean): 'sunk' | 'water' | 'stop' | 'roll' {
    const sub = 4;
    const dt = ms / 1000 / sub;
    const h = this.hole;
    for (let s = 0; s < sub; s += 1) {
      let ax = 0;
      let ay = 0;
      for (const sl of h.slopes) {
        if (inRect(sl, b.x, b.y)) {
          ax += sl.ax * this.cfg.slopeForce;
          ay += sl.ay * this.cfg.slopeForce;
        }
      }
      const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sp > 1e-6) {
        const dec = Math.min(sp, this.cfg.friction * dt + sp * 0.6 * dt);
        b.vx -= (b.vx / sp) * dec;
        b.vy -= (b.vy / sp) * dec;
      }
      b.vx += ax * dt;
      b.vy += ay * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const o = h.outline;
      let hit = 0;
      for (let i = 0; i < o.length; i += 1) {
        const p = o[i]!;
        const q = o[(i + 1) % o.length]!;
        hit = Math.max(hit, sportsBounceOffSegment(b, p[0], p[1], q[0], q[1], 3, 0.72, 0.98));
      }
      for (const w of h.walls) hit = Math.max(hit, sportsBounceOffSegment(b, w[0], w[1], w[2], w[3], 3, 0.72, 0.98));
      const bl = this.bladeAt(atMs + (s * ms) / sub);
      if (bl) {
        const bh = sportsBounceOffSegment(b, bl[0], bl[1], bl[2], bl[3], 4, 0.8, 1);
        if (bh > 0) {
          // The spinning blade gives the ball a small kick along its swing.
          const bd = this.hole.blade!;
          const a = ((atMs + (s * ms) / sub) / 1000) * bd.speed;
          b.vx += -detSin(a) * 40;
          b.vy += detCos(a) * 40;
          if (events) this.emit('blade', b.x, b.y);
        }
        hit = Math.max(hit, bh);
      }
      if (events && hit > 60) this.emit('wall', b.x, b.y, Math.round(hit));
      for (const wr of h.water) if (inRect(wr, b.x, b.y)) return 'water';
      const cx = b.x - this.cup.x;
      const cy = b.y - this.cup.y;
      const d2 = cx * cx + cy * cy;
      if (d2 < (GOLF_CUP_R - 2) * (GOLF_CUP_R - 2)) {
        const v2 = b.vx * b.vx + b.vy * b.vy;
        if (v2 < 340 * 340) return 'sunk';
        if (events) this.emit('lip', b.x, b.y);
      }
    }
    const v2 = b.vx * b.vx + b.vy * b.vy;
    let onSlope = false;
    for (const sl of h.slopes) if (inRect(sl, b.x, b.y)) onSlope = true;
    if (v2 < 64 && !onSlope) {
      b.vx = 0;
      b.vy = 0;
      return 'stop';
    }
    return 'roll';
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    if (this.phase === 'rolling') {
      const r = this.advanceBall(this.ball, ms, this.elapsedMs - ms, true);
      if (r === 'sunk') {
        this.ball.x = this.cup.x;
        this.ball.y = this.cup.y;
        this.finishHole(true);
      } else if (r === 'water') {
        this.splashes += 1;
        this.strokes += 1;
        this.totalStrokes += 1;
        this.emit('splash', this.ball.x, this.ball.y);
        this.ball = { x: this.lastRest.x, y: this.lastRest.y, vx: 0, vy: 0, r: GOLF_BALL_R, moving: false };
        this.afterRest();
      } else if (r === 'stop' || this.phaseMs > 9000) {
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.moving = false;
        this.afterRest();
      }
    } else if (this.phase === 'holed' && this.phaseMs >= 1400) {
      this.holeIdx += 1;
      if (this.holeIdx >= this.order.length) {
        this.end();
        return;
      }
      this.loadHole();
    }
  }

  private afterRest(): void {
    if (this.strokes >= this.maxStrokes()) {
      this.finishHole(false);
      return;
    }
    this.phase = 'aim';
    this.phaseMs = 0;
  }

  private finishHole(holed: boolean): void {
    this.ball.moving = false;
    const par = this.hole.par;
    const s = this.strokes;
    let pts = Math.max(0, 120 + (par - s) * 45);
    if (holed && s === 1) {
      pts += 150;
      this.aces += 1;
    }
    if (!holed) pts = 0;
    this.score += pts;
    this.parTotal += par;
    this.card.push(holed ? s : s + 1);
    const diff = s - par;
    const name = !holed ? 'PICKED UP' : s === 1 ? 'HOLE IN ONE!' : diff <= -2 ? 'EAGLE!' : diff === -1 ? 'BIRDIE!' : diff === 0 ? 'PAR' : diff === 1 ? 'BOGEY' : `+${diff}`;
    this.emit(holed ? 'sunk' : 'pickup', this.cup.x, this.cup.y, pts, name);
    this.phase = 'holed';
    this.phaseMs = 0;
  }

  // ---------- reference-bot helpers (never used by gameplay) ----------
  private fieldCache: { hole: number; cupX: number; cupY: number; dist: Float64Array } | null = null;

  /** Walking distance to the cup on a 10px grid around walls and water (bot only). */
  botDistance(x: number, y: number): number {
    const key = this.order[this.holeIdx]!;
    if (!this.fieldCache || this.fieldCache.hole !== key || this.fieldCache.cupX !== this.cup.x || this.fieldCache.cupY !== this.cup.y) {
      this.fieldCache = { hole: key, cupX: this.cup.x, cupY: this.cup.y, dist: this.buildField() };
    }
    const gx = sportsClamp(Math.floor(x / 10), 0, 41);
    const gy = sportsClamp(Math.floor(y / 10), 0, 63);
    const d = this.fieldCache.dist[gy * 42 + gx]!;
    return d >= 1e8 ? 1e5 : d;
  }

  private buildField(): Float64Array {
    const W = 42;
    const H = 64;
    const blocked = new Uint8Array(W * H);
    const h = this.hole;
    const segs: [number, number, number, number][] = [...h.walls];
    for (let i = 0; i < h.outline.length; i += 1) {
      const p = h.outline[i]!;
      const q = h.outline[(i + 1) % h.outline.length]!;
      segs.push([p[0], p[1], q[0], q[1]]);
    }
    const inside = (x: number, y: number) => {
      let c = false;
      const o = h.outline;
      for (let i = 0, j = o.length - 1; i < o.length; j = i, i += 1) {
        const [xi, yi] = o[i]!;
        const [xj, yj] = o[j]!;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    for (let gy = 0; gy < H; gy += 1) {
      for (let gx = 0; gx < W; gx += 1) {
        const x = gx * 10 + 5;
        const y = gy * 10 + 5;
        let bad = !inside(x, y) || h.water.some((r) => inRect(r, x, y));
        if (!bad) {
          for (const s of segs) {
            const sx = s[2] - s[0];
            const sy = s[3] - s[1];
            const l2 = sx * sx + sy * sy;
            const t = sportsClamp(l2 > 0 ? ((x - s[0]) * sx + (y - s[1]) * sy) / l2 : 0, 0, 1);
            const ex = s[0] + sx * t - x;
            const ey = s[1] + sy * t - y;
            if (ex * ex + ey * ey < 7 * 7) {
              bad = true;
              break;
            }
          }
        }
        blocked[gy * W + gx] = bad ? 1 : 0;
      }
    }
    const dist = new Float64Array(W * H).fill(1e9);
    const start = Math.floor(this.cup.y / 10) * W + Math.floor(this.cup.x / 10);
    dist[start] = 0;
    const queue = [start];
    for (let qi = 0; qi < queue.length; qi += 1) {
      const c = queue[qi]!;
      const cx = c % W;
      const cy = Math.floor(c / W);
      for (const [dx, dy, w] of [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]] as const) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (blocked[n] && n !== start) continue;
        if (dist[c]! + w < dist[n]!) {
          dist[n] = dist[c]! + w;
          queue.push(n);
        }
      }
    }
    return dist;
  }

  /** Simulates a putt from the current rest position (bot only). */
  botTry(dx: number, dy: number): number {
    const v = this.velocityFromDrag(dx, dy);
    const b: GolfBall = { x: this.ball.x, y: this.ball.y, vx: v.vx, vy: v.vy, r: GOLF_BALL_R, moving: true };
    let t = this.elapsedMs;
    for (let i = 0; i < 400; i += 1) {
      const r = this.advanceBall(b, 20, t, false);
      t += 20;
      if (r === 'sunk') return -1000;
      if (r === 'water') return 5000;
      if (r === 'stop') break;
    }
    return this.botDistance(b.x, b.y);
  }

  summary(): Record<string, unknown> {
    return { holes: this.card.length, strokes: this.totalStrokes, par: this.parTotal, aces: this.aces, splashes: this.splashes };
  }
}

export const MINI_GOLF = defineTickGame<MiniGolfConfig, MiniGolfSim>({
  meta: {
    id: 'mini-golf',
    name: 'Mini Golf',
    category: 'sports',
    description:
      'Six hand-built putting holes with bumpers, slopes, a lagoon and a spinning windmill gate. Read the green, judge the pace and beat par.',
    instructions:
      'Press anywhere, pull back away from where you want the ball to go and release to putt — the longer the pull, the harder the putt. Walls bounce, slopes curve the ball, water costs a stroke and a ball that is moving too fast skips over the cup. Each hole scores 120 for par, ±45 per stroke under or over, and a hole-in-one adds 150.',
    controls: 'Pull back and release (mouse or touch). Keyboard: arrows aim, W/S power, Space putts.',
    displayOrder: 65,
    engineVersion: '1.0.0',
    width: GOLF_W,
    height: GOLF_H,
    inputBounds: { aMax: 1, xMax: 600, yMax: 600 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2790, 3165, 3300, 3465],
    params: {
      holes: { kind: 'int', min: 3, max: 6, def: 6, label: 'Holes' },
      maxPower: { kind: 'int', min: 400, max: 1100, def: 780, label: 'Full-power putt speed (px/s)' },
      friction: { kind: 'int', min: 80, max: 400, def: 210, label: 'Green friction (px/s²)' },
      slopeForce: { kind: 'int', min: 0, max: 400, def: 250, label: 'Slope strength (px/s²)' },
    },
  },
  create: (seed, cfg) => new MiniGolfSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'aim' || sim.phaseMs < 900 || rng() < 0.85) return null;
    // Evaluate a fan of putts by walking distance to the cup, then add human error.
    let best = { dx: 0, dy: 40, v: 1e9 };
    for (let k = 0; k < 32; k += 1) {
      const a = (k / 32) * Math.PI * 2;
      for (const len of [30, 55, 80, 110, 150]) {
        const dx = Math.round(detCos(a) * len);
        const dy = Math.round(detSin(a) * len);
        const v = sim.botTry(dx, dy);
        if (v < best.v) best = { dx, dy, v };
      }
    }
    const ang = sportsNoise(rng) * 0.11;
    const scale = 1 + sportsNoise(rng) * 0.14;
    const c = detCos(ang);
    const s = detSin(ang);
    const dx = (best.dx * c - best.dy * s) * scale;
    const dy = (best.dx * s + best.dy * c) * scale;
    return [1, sportsClamp(Math.round(dx + GOLF_DRAG_OFFSET), 0, 600), sportsClamp(Math.round(dy + GOLF_DRAG_OFFSET), 0, 600)];
  },
});
