import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface RocketDashConfig extends TickConfigBase {
  startScroll: number;
  maxScroll: number;
  startGap: number;
  minGap: number;
  thrustPower: number;
  hullPoints: number;
}

/** Logical layout (landscape 640x360). */
export const ROCKET_DASH_VIEW = { w: 640, h: 360, rocketX: 150, r: 11, sample: 16 } as const;
/** a: 1 = thrust on (press), 2 = thrust off (release). */
export const ROCKET_DASH_ACTIONS = { press: 1, release: 2 } as const;

export type RocketDashObstacleKind = 'top' | 'bottom' | 'block' | 'mine';
export interface RocketDashObstacle {
  id: number;
  kind: RocketDashObstacleKind;
  /** World x of the left edge (mine: centre). */
  x: number;
  w: number;
  /** Rect top/bottom in screen y (mine: centre y + amplitude). */
  y0: number;
  y1: number;
  amp: number;
  phase: number;
  passed: boolean;
  grazed: boolean;
}
export interface RocketDashStar {
  id: number;
  x: number;
  y: number;
  gem: boolean;
}

const V = ROCKET_DASH_VIEW;

/**
 * One-button cave flyer. The cave is a seeded random walk sampled every 16 px; the gap narrows
 * with distance and obstacles always leave an opening the rocket can physically reach.
 */
export class RocketDashSim extends TickSimBase {
  y = V.h / 2;
  vy = 0;
  thrust = false;
  /** Sim time of the last thrust toggle (clients and the bot keep toggles >= 100ms apart). */
  lastToggleMs = -1000;
  dist = 0;
  scroll: number;
  hull: number;
  invulnMs = 0;
  stars = 0;
  gems = 0;
  passedCount = 0;
  grazes = 0;
  hits = 0;
  bonus = 0;
  /** Cave walls: sample i sits at world x = (base + i) * 16. */
  top: number[] = [];
  bot: number[] = [];
  base = 0;
  obstacles: RocketDashObstacle[] = [];
  starList: RocketDashStar[] = [];
  private genCenter = V.h / 2;
  private genTarget = V.h / 2;
  private genHold = 0;
  private nextObstacleX = 700;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: RocketDashConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:rocket-dash`);
    this.scroll = cfg.startScroll;
    this.hull = cfg.hullPoints;
    this.generate();
  }

  /** Gap at a world x (narrows with distance). */
  gapAt(wx: number): number {
    return Math.max(this.cfg.minGap, this.cfg.startGap - wx * 0.0065);
  }

  private generate(): void {
    const need = Math.floor((this.dist + V.w + 400) / V.sample) + 2;
    while (this.base + this.top.length < need) {
      const i = this.base + this.top.length;
      const wx = i * V.sample;
      const gap = this.gapAt(wx);
      if (this.genHold <= 0) {
        const margin = gap / 2 + 18;
        this.genTarget = margin + this.rng() * Math.max(1, V.h - margin * 2);
        this.genHold = 10 + Math.floor(this.rng() * 18);
      }
      this.genHold -= 1;
      const d = this.genTarget - this.genCenter;
      this.genCenter += Math.max(-3.5, Math.min(3.5, d * 0.2));
      const jag = wx < 400 ? 0 : 3;
      const t = this.genCenter - gap / 2 + (this.rng() * 2 - 1) * jag;
      const b = this.genCenter + gap / 2 + (this.rng() * 2 - 1) * jag;
      this.top.push(Math.max(8, t));
      this.bot.push(Math.min(V.h - 8, b));
    }
    while (this.nextObstacleX < this.dist + V.w + 300) {
      this.placeObstacle(this.nextObstacleX);
      const spacing = Math.max(230, 420 - this.dist * 0.012);
      this.nextObstacleX += spacing + this.rng() * 160;
    }
    // Trim samples far behind the rocket.
    const drop = Math.floor((this.dist - 200) / V.sample) - this.base;
    if (drop > 64) {
      this.top.splice(0, drop);
      this.bot.splice(0, drop);
      this.base += drop;
    }
  }

  /** Wall heights at world x (linear interpolation between samples). */
  wallsAt(wx: number): [number, number] {
    const f = wx / V.sample - this.base;
    const i = Math.max(0, Math.min(this.top.length - 2, Math.floor(f)));
    const k = Math.max(0, Math.min(1, f - i));
    return [this.top[i]! + (this.top[i + 1]! - this.top[i]!) * k, this.bot[i]! + (this.bot[i + 1]! - this.bot[i]!) * k];
  }

  private placeObstacle(wx: number): void {
    const w = 34;
    const [t0, b0] = this.wallsAt(wx);
    const [t1, b1] = this.wallsAt(wx + w);
    const top = Math.max(t0, t1);
    const bot = Math.min(b0, b1);
    const gap = bot - top;
    const open = Math.max(88, gap * 0.52);
    const r = this.rng();
    const level = this.dist / 3000;
    let kind: RocketDashObstacleKind = r < 0.35 ? 'top' : r < 0.7 ? 'bottom' : r < 0.85 + Math.min(0.1, level * 0.02) ? 'block' : 'mine';
    if (gap < open + 40 && kind === 'block') kind = 'mine';
    const id = this.nextId++;
    let starY = (top + bot) / 2;
    if (kind === 'top') {
      const y1 = bot - open;
      this.obstacles.push({ id, kind, x: wx, w, y0: Math.min(top, y1) - 40, y1, amp: 0, phase: 0, passed: false, grazed: false });
      starY = y1 + open / 2;
    } else if (kind === 'bottom') {
      const y0 = top + open;
      this.obstacles.push({ id, kind, x: wx, w, y0, y1: Math.max(bot, y0) + 40, amp: 0, phase: 0, passed: false, grazed: false });
      starY = top + open / 2;
    } else if (kind === 'block') {
      const h = Math.max(26, gap - open * 1.45);
      const goTop = this.rng() < 0.5;
      const y0 = goTop ? top + open * 0.72 : bot - open * 0.72 - h;
      this.obstacles.push({ id, kind, x: wx, w, y0, y1: y0 + h, amp: 0, phase: 0, passed: false, grazed: false });
      starY = goTop ? top + open * 0.36 : bot - open * 0.36;
    } else {
      const amp = Math.max(0, Math.min(gap / 2 - 50, 26 + level * 6));
      this.obstacles.push({
        id,
        kind,
        x: wx + w / 2,
        w: 15,
        y0: (top + bot) / 2,
        y1: 0,
        amp,
        phase: Math.floor(this.rng() * 1024),
        passed: false,
        grazed: false,
      });
      starY = this.rng() < 0.5 ? top + 26 : bot - 26;
    }
    // A short arc of stars threading the opening (sometimes a rare gem).
    const n = 3 + Math.floor(this.rng() * 3);
    const gem = this.rng() < 0.12;
    for (let s = 0; s < n; s += 1) {
      this.starList.push({ id: this.nextId++, x: wx + w / 2 + (s - (n - 1) / 2) * 30, y: starY, gem: gem && s === Math.floor(n / 2) });
    }
  }

  /** Mine centre y at the current clock. */
  mineY(o: RocketDashObstacle): number {
    return o.y0 + o.amp * detSin(((o.phase + this.elapsedMs * 0.35) / 1024) * 2 * Math.PI);
  }

  /** Net upward acceleration while thrusting (px/s^2). */
  thrustNet(): number {
    return this.cfg.thrustPower - 820;
  }

  input(a: number): void {
    if (this.over) return;
    if (a === 1 && !this.thrust) {
      this.thrust = true;
      this.lastToggleMs = this.elapsedMs;
      this.emit('thrust');
    } else if (a === 2 && this.thrust) {
      this.thrust = false;
      this.lastToggleMs = this.elapsedMs;
    }
  }

  private hit(): void {
    this.hits += 1;
    this.hull -= 1;
    this.invulnMs = 1600;
    this.emit('crash', V.rocketX, this.y, this.hull);
    const [t, b] = this.wallsAt(this.dist + V.rocketX);
    this.y = (t + b) / 2;
    this.vy = 0;
    if (this.hull <= 0) {
      this.emit('wreck', V.rocketX, this.y);
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const sec = this.elapsedMs / 1000;
    this.scroll = Math.min(this.cfg.maxScroll, this.cfg.startScroll + sec * 2.4);
    this.dist += this.scroll * dt;
    this.generate();
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const g = 820;
    this.vy += (this.thrust ? -this.cfg.thrustPower + g : g) * dt;
    this.vy = Math.max(-380, Math.min(420, this.vy));
    this.y += this.vy * dt;

    const rx = this.dist + V.rocketX;
    let collided = false;
    for (const dx of [-V.r, 0, V.r]) {
      const [t, b] = this.wallsAt(rx + dx);
      const yy = dx === 0 ? V.r : V.r * 0.7;
      if (this.y - yy < t || this.y + yy > b) collided = true;
    }
    for (const o of this.obstacles) {
      if (o.kind === 'mine') {
        const my = this.mineY(o);
        const dx = o.x - rx;
        const dy = my - this.y;
        const rr = o.w + V.r - 3;
        if (dx * dx + dy * dy < rr * rr) collided = true;
        else if (!o.grazed && dx * dx + dy * dy < (rr + 16) * (rr + 16)) o.grazed = true;
        if (!o.passed && o.x + o.w < rx - V.r) {
          o.passed = true;
          this.passedCount += 1;
          this.bonus += 10 + (o.grazed ? 15 : 0);
          if (o.grazed) {
            this.grazes += 1;
            this.emit('graze', V.rocketX, this.y, 15);
          }
        }
        continue;
      }
      const cx = Math.max(o.x, Math.min(rx, o.x + o.w));
      const cy = Math.max(o.y0, Math.min(this.y, o.y1));
      const dx = rx - cx;
      const dy = this.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < (V.r - 2) * (V.r - 2)) collided = true;
      else if (!o.grazed && d2 < (V.r + 14) * (V.r + 14)) o.grazed = true;
      if (!o.passed && o.x + o.w < rx - V.r) {
        o.passed = true;
        this.passedCount += 1;
        this.bonus += 10 + (o.grazed ? 15 : 0);
        if (o.grazed) {
          this.grazes += 1;
          this.emit('graze', V.rocketX, this.y, 15);
        }
      }
    }
    if (collided && this.invulnMs <= 0) this.hit();
    if (this.over) {
      this.score = Math.floor(this.dist / 20) + this.bonus;
      return;
    }

    const keep: RocketDashStar[] = [];
    for (const s of this.starList) {
      const dx = s.x - rx;
      const dy = s.y - this.y;
      if (dx * dx + dy * dy < 22 * 22) {
        const pts = s.gem ? 100 : 20;
        if (s.gem) this.gems += 1;
        else this.stars += 1;
        this.bonus += pts;
        this.emit(s.gem ? 'gem' : 'star', s.x - this.dist, s.y, pts);
        continue;
      }
      if (s.x > this.dist - 40) keep.push(s);
    }
    this.starList = keep;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > this.dist - 60);
    this.score = Math.floor(this.dist / 20) + this.bonus;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.floor(this.dist / 20),
      stars: this.stars,
      gems: this.gems,
      obstaclesPassed: this.passedCount,
      grazes: this.grazes,
      hits: this.hits,
    };
  }
}

export const ROCKET_DASH = defineTickGame<RocketDashConfig, RocketDashSim>({
  meta: {
    id: 'rocket-dash',
    name: 'Rocket Dash',
    category: 'racing',
    description:
      'One button, one tiny rocket, one endless cave. Hold to thrust, let go to drop, and thread the stars through pillars and drifting mines as the tunnel squeezes tighter.',
    instructions:
      'Hold anywhere (or Space / Up / mouse button) to fire the thruster and climb; release to fall. Collect stars and rare gems, and slip past pillars and mines — passing close scores a graze bonus. Hitting a wall or obstacle costs hull; the run ends when the hull is gone or the timer runs out. The cave narrows and speeds up the further you fly.',
    controls: 'Hold to thrust: touch, mouse, Space or Up arrow.',
    displayOrder: 41,
    engineVersion: '1.0.0',
    width: 640,
    height: 360,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [14898, 15647, 15821, 16117],
    params: {
      startScroll: { kind: 'int', min: 140, max: 300, def: 190, label: 'Start speed (px/s)' },
      maxScroll: { kind: 'int', min: 260, max: 520, def: 380, label: 'Top speed (px/s)' },
      startGap: { kind: 'int', min: 180, max: 300, def: 250, label: 'Starting cave height (px)' },
      minGap: { kind: 'int', min: 110, max: 200, def: 132, label: 'Narrowest cave height (px)' },
      thrustPower: { kind: 'int', min: 1400, max: 2400, def: 1780, label: 'Thruster power' },
      hullPoints: { kind: 'int', min: 1, max: 5, def: 3, label: 'Hull points' },
    },
  },
  create: (seed, cfg) => new RocketDashSim(seed, cfg),
  bot: (sim, rng) => {
    // Casual pilot: aims for the safe line ~0.3s ahead, toggles at most every 100ms, wobbles a bit.
    if (sim.elapsedMs - sim.lastToggleMs < 100) return null;
    const look = sim.dist + V.rocketX + 40 + sim.scroll * 0.45;
    const [t, b] = sim.wallsAt(look);
    let target = (t + b) / 2;
    for (const o of sim.obstacles) {
      if (o.x + o.w < sim.dist + V.rocketX - 14 || o.x > look + 90) continue;
      if (o.kind === 'top') target = (o.y1 + b) / 2;
      else if (o.kind === 'bottom') target = (t + o.y0) / 2;
      else if (o.kind === 'block') target = sim.y < (o.y0 + o.y1) / 2 ? (Math.max(t, sim.wallsAt(o.x)[0]) + o.y0) / 2 : (o.y1 + Math.min(b, sim.wallsAt(o.x)[1])) / 2;
      else target = sim.mineY(o) > (t + b) / 2 ? t + 28 : b - 28;
      break;
    }
    for (const s of sim.starList) {
      const dx = s.x - (sim.dist + V.rocketX);
      if (dx > 20 && dx < 140 && Math.abs(s.y - target) < 40) {
        target = s.y;
        break;
      }
    }
    target += (rng() - 0.5) * 26;
    // Stay inside the tightest part of the cave between here and the look-ahead point.
    let hi = 0;
    let lo: number = V.h;
    for (let wx = sim.dist + V.rocketX - V.r; wx <= look + 40; wx += V.sample) {
      const [tt, bb] = sim.wallsAt(wx);
      hi = Math.max(hi, tt);
      lo = Math.min(lo, bb);
    }
    for (const o of sim.obstacles) {
      const near = o.x - (sim.dist + V.rocketX);
      if (near > 60 || o.x + o.w < sim.dist + V.rocketX - V.r) continue;
      if (o.kind === 'top') hi = Math.max(hi, o.y1);
      else if (o.kind === 'bottom') lo = Math.min(lo, o.y0);
      else if (o.kind === 'block') {
        if (sim.y < (o.y0 + o.y1) / 2) lo = Math.min(lo, o.y0);
        else hi = Math.max(hi, o.y1);
      }
    }
    if (lo - hi > 2 * (V.r + 12)) target = Math.max(hi + V.r + 12, Math.min(lo - V.r - 12, target));
    else target = (hi + lo) / 2;
    // Bang-bang with braking distance: where would we stop if we switched now?
    const lag = sim.vy * 0.06;
    const stop =
      sim.vy < 0 ? sim.y + lag - (sim.vy * sim.vy) / (2 * 820) : sim.y + lag + (sim.vy * sim.vy) / (2 * (sim.thrustNet() || 1));
    const want = stop > target + 4 ? true : stop < target - 4 ? false : sim.thrust;
    if (rng() < 0.06) return null;
    if (want !== sim.thrust) return [want ? 1 : 2];
    return null;
  },
});
