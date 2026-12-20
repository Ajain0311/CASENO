import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsBounceOffPoint, sportsBounceOffSegment, sportsClamp, sportsCollideCircles, sportsNoise, type SportsBody } from './physics.js';

export interface PoolShotConfig extends TickConfigBase {
  extraShots: number;
  maxPower: number;
  friction: number;
}

export const POOL_W = 640;
export const POOL_H = 400;
export const POOL_T = { left: 50, right: 590, top: 50, bottom: 350 } as const;
export const POOL_BALL_R = 10;
export const POOL_DRAG_OFFSET = 300;
export const POOL_MAX_DRAG = 160;
export const POOL_POCKETS: { x: number; y: number; r: number }[] = [
  { x: 44, y: 44, r: 19 },
  { x: 320, y: 37, r: 17 },
  { x: 596, y: 44, r: 19 },
  { x: 44, y: 356, r: 19 },
  { x: 320, y: 363, r: 17 },
  { x: 596, y: 356, r: 19 },
];
const T = POOL_T;
/** Cushion segments with gaps at the pockets. */
export const POOL_CUSHIONS: [number, number, number, number][] = [
  [T.left + 24, T.top, 320 - 20, T.top],
  [320 + 20, T.top, T.right - 24, T.top],
  [T.left + 24, T.bottom, 320 - 20, T.bottom],
  [320 + 20, T.bottom, T.right - 24, T.bottom],
  [T.left, T.top + 24, T.left, T.bottom - 24],
  [T.right, T.top + 24, T.right, T.bottom - 24],
];
const HEAD = { x: 180, y: 200 };
const SUB = 8;

export interface PoolBall extends SportsBody {
  id: number;
  potted: boolean;
}

type Phase = 'aim' | 'rolling' | 'between';

/** Pool score attack: pot every object ball of the rack within a limited number of shots. */
export class PoolShotSim extends TickSimBase {
  phase: Phase = 'aim';
  phaseMs = 0;
  rack = 0;
  balls: PoolBall[] = [];
  cue: PoolBall = { x: HEAD.x, y: HEAD.y, vx: 0, vy: 0, r: POOL_BALL_R, id: 0, potted: false };
  shotsLeft = 0;
  streak = 0;
  potted = 0;
  shots = 0;
  scratches = 0;
  bestCombo = 0;
  private pottedThisShot = 0;
  private scratchedThisShot = false;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: PoolShotConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:pool-shot`);
    this.newRack();
  }

  remaining(): number {
    let n = 0;
    for (const b of this.balls) if (!b.potted) n += 1;
    return n;
  }

  private newRack(): void {
    this.rack += 1;
    const balls: PoolBall[] = [];
    const j = () => Math.round((this.rng() * 2 - 1) * 6) / 10;
    if (this.rack === 1) {
      // triangle of ten, apex toward the cue ball
      let id = 1;
      for (let row = 0; row < 4; row += 1) {
        for (let i = 0; i <= row; i += 1) {
          balls.push({ x: 430 + row * 17.4 + j(), y: 200 + (i - row / 2) * 20.4 + j(), vx: 0, vy: 0, r: POOL_BALL_R, id: id++, potted: false });
        }
      }
    } else {
      const n = 6 + Math.min(3, Math.floor(this.rng() * 4));
      let id = 1;
      let guard = 0;
      while (balls.length < n && guard < 500) {
        guard += 1;
        const x = 90 + Math.floor(this.rng() * 460);
        const y = 80 + Math.floor(this.rng() * 240);
        const ok = balls.every((b) => (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > 30 * 30) && (x - HEAD.x) * (x - HEAD.x) + (y - HEAD.y) * (y - HEAD.y) > 50 * 50;
        const nearPocket = POOL_POCKETS.some((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < 45 * 45);
        if (ok && !nearPocket) balls.push({ x, y, vx: 0, vy: 0, r: POOL_BALL_R, id: id++, potted: false });
      }
    }
    this.balls = balls;
    this.cue = { x: HEAD.x, y: HEAD.y, vx: 0, vy: 0, r: POOL_BALL_R, id: 0, potted: false };
    this.shotsLeft = balls.length + this.cfg.extraShots;
    this.streak = 0;
    this.phase = 'aim';
    this.phaseMs = 0;
    this.emit('rack', this.rack, 0, balls.length);
  }

  velocityFromDrag(dx: number, dy: number): { vx: number; vy: number } {
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-6) return { vx: 0, vy: 0 };
    const p = Math.min(len, POOL_MAX_DRAG) / POOL_MAX_DRAG;
    return { vx: (-dx / len) * p * this.cfg.maxPower, vy: (-dy / len) * p * this.cfg.maxPower };
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 1 || this.phase !== 'aim') return;
    const dx = x - POOL_DRAG_OFFSET;
    const dy = y - POOL_DRAG_OFFSET;
    if (dx * dx + dy * dy < 14 * 14) return;
    const v = this.velocityFromDrag(dx, dy);
    this.cue.vx = v.vx;
    this.cue.vy = v.vy;
    this.phase = 'rolling';
    this.phaseMs = 0;
    this.shots += 1;
    this.shotsLeft -= 1;
    this.pottedThisShot = 0;
    this.scratchedThisShot = false;
    this.emit('shot', this.cue.x, this.cue.y, Math.round(Math.sqrt(v.vx * v.vx + v.vy * v.vy)));
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    if (this.phase === 'between') {
      if (this.phaseMs >= 1200) this.newRack();
      return;
    }
    if (this.phase !== 'rolling') return;
    const all = [this.cue, ...this.balls];
    // Adaptive sub-steps: enough that the fastest ball moves at most ~4 px per sub-step.
    let vmax2 = 0;
    for (const b of all) if (!b.potted) vmax2 = Math.max(vmax2, b.vx * b.vx + b.vy * b.vy);
    const sub = Math.max(1, Math.min(SUB, Math.ceil((Math.sqrt(vmax2) * ms) / 1000 / 4)));
    const dt = ms / 1000 / sub;
    for (let s = 0; s < sub; s += 1) {
      for (const b of all) {
        if (b.potted) continue;
        const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (sp > 0) {
          const dec = Math.min(sp, this.cfg.friction * dt + sp * 0.22 * dt);
          b.vx -= (b.vx / sp) * dec;
          b.vy -= (b.vy / sp) * dec;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
      }
      for (let i = 0; i < all.length; i += 1) {
        const a = all[i]!;
        if (a.potted) continue;
        const aStill = a.vx === 0 && a.vy === 0;
        for (let k = i + 1; k < all.length; k += 1) {
          const b = all[k]!;
          if (b.potted || (aStill && b.vx === 0 && b.vy === 0)) continue;
          const hit = sportsCollideCircles(a, b, 1, 1, 0.95);
          if (hit > 80 && s === 0) this.emit('click', (a.x + b.x) / 2, (a.y + b.y) / 2, Math.round(hit));
        }
        const m = POOL_BALL_R + 4;
        if (a.x > T.left + m && a.x < T.right - m && a.y > T.top + m && a.y < T.bottom - m) continue;
        let cush = 0;
        for (const c of POOL_CUSHIONS) {
          cush = Math.max(cush, sportsBounceOffSegment(a, c[0], c[1], c[2], c[3], 0, 0.78, 0.97));
          cush = Math.max(cush, sportsBounceOffPoint(a, c[0], c[1], 2.5, 0.6));
          cush = Math.max(cush, sportsBounceOffPoint(a, c[2], c[3], 2.5, 0.6));
        }
        if (cush > 120 && s === 0) this.emit('cushion', a.x, a.y, Math.round(cush));
        this.checkPocket(a);
      }
    }
    let moving = false;
    for (const b of all) {
      if (b.potted) continue;
      if (b.vx * b.vx + b.vy * b.vy < 25) {
        b.vx = 0;
        b.vy = 0;
      } else moving = true;
    }
    if (!moving || this.phaseMs > 12000) this.endShot();
  }

  private checkPocket(b: PoolBall): void {
    let pocket = -1;
    for (let i = 0; i < POOL_POCKETS.length; i += 1) {
      const p = POOL_POCKETS[i]!;
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      if (dx * dx + dy * dy < p.r * p.r) pocket = i;
    }
    const escaped = b.x < T.left - 30 || b.x > T.right + 30 || b.y < T.top - 30 || b.y > T.bottom + 30;
    if (pocket < 0 && !escaped) return;
    b.potted = true;
    b.vx = 0;
    b.vy = 0;
    const p = POOL_POCKETS[pocket < 0 ? 0 : pocket]!;
    if (b.id === 0) {
      this.scratchedThisShot = true;
      this.emit('scratch', p.x, p.y);
      return;
    }
    this.pottedThisShot += 1;
    this.potted += 1;
    const streakBonus = 25 * Math.min(4, this.streak);
    const comboBonus = this.pottedThisShot >= 2 ? 50 * (this.pottedThisShot - 1) : 0;
    const pts = 100 + streakBonus + comboBonus;
    this.score += pts;
    this.emit('pot', p.x, p.y, pts, this.pottedThisShot >= 2 ? `COMBO x${this.pottedThisShot}` : '');
  }

  private endShot(): void {
    if (this.pottedThisShot > this.bestCombo) this.bestCombo = this.pottedThisShot;
    if (this.pottedThisShot > 0 && !this.scratchedThisShot) this.streak += 1;
    else this.streak = 0;
    if (this.scratchedThisShot) {
      this.scratches += 1;
      this.shotsLeft = Math.max(0, this.shotsLeft - 1);
      this.cue = { x: HEAD.x, y: HEAD.y, vx: 0, vy: 0, r: POOL_BALL_R, id: 0, potted: false };
      for (let tries = 0; tries < 12 && this.balls.some((b) => !b.potted && (b.x - this.cue.x) * (b.x - this.cue.x) + (b.y - this.cue.y) * (b.y - this.cue.y) < 24 * 24); tries += 1) {
        this.cue.y = HEAD.y + (tries % 2 === 0 ? 1 : -1) * 24 * Math.ceil((tries + 1) / 2);
      }
    }
    if (this.remaining() === 0) {
      const bonus = 200 + 40 * this.shotsLeft;
      this.score += bonus;
      this.emit('cleared', POOL_W / 2, POOL_H / 2, bonus);
      this.phase = 'between';
      this.phaseMs = 0;
      return;
    }
    if (this.shotsLeft <= 0) {
      this.emit('outOfShots', POOL_W / 2, POOL_H / 2, this.remaining());
      this.phase = 'between';
      this.phaseMs = 0;
      return;
    }
    this.phase = 'aim';
    this.phaseMs = 0;
  }

  /** First ball the cue would contact along a direction (fair aiming guide for every player). */
  aimGuide(ux: number, uy: number): { gx: number; gy: number; ball: PoolBall | null; ox: number; oy: number } {
    const c = this.cue;
    let best = 1e9;
    let hit: PoolBall | null = null;
    for (const b of this.balls) {
      if (b.potted) continue;
      const fx = b.x - c.x;
      const fy = b.y - c.y;
      const along = fx * ux + fy * uy;
      if (along <= 0) continue;
      const perp2 = fx * fx + fy * fy - along * along;
      const rr = 4 * POOL_BALL_R * POOL_BALL_R;
      if (perp2 > rr) continue;
      const t = along - Math.sqrt(rr - perp2);
      if (t < best) {
        best = t;
        hit = b;
      }
    }
    if (!hit) {
      // distance to the cushion box
      const tx = ux > 0 ? (T.right - POOL_BALL_R - c.x) / ux : ux < 0 ? (T.left + POOL_BALL_R - c.x) / ux : 1e9;
      const ty = uy > 0 ? (T.bottom - POOL_BALL_R - c.y) / uy : uy < 0 ? (T.top + POOL_BALL_R - c.y) / uy : 1e9;
      const t = Math.max(0, Math.min(tx, ty));
      return { gx: c.x + ux * t, gy: c.y + uy * t, ball: null, ox: 0, oy: 0 };
    }
    const gx = c.x + ux * best;
    const gy = c.y + uy * best;
    const nx = hit.x - gx;
    const ny = hit.y - gy;
    const nl = Math.sqrt(nx * nx + ny * ny) || 1;
    return { gx, gy, ball: hit, ox: nx / nl, oy: ny / nl };
  }

  summary(): Record<string, unknown> {
    return { racks: this.rack, potted: this.potted, shots: this.shots, scratches: this.scratches, bestCombo: this.bestCombo };
  }
}

export const POOL_SHOT = defineTickGame<PoolShotConfig, PoolShotSim>({
  meta: {
    id: 'pool-shot',
    name: 'Pool Shot',
    category: 'sports',
    description:
      'Score-attack pool on a full six-pocket table. Clear each rack within a limited number of shots, chain pots for streak bonuses and sink combos.',
    instructions:
      'Press anywhere and pull back away from the direction you want to shoot; release to strike — the longer the pull, the harder the shot. The guide shows where the cue ball will first make contact and where that ball will head. Each pot scores 100, consecutive potting shots add a streak bonus, several balls in one shot add a combo bonus and clearing a rack pays 200 plus 40 per shot left. Potting the cue ball costs an extra shot.',
    controls: 'Pull back and release (mouse or touch). Keyboard: ←/→ aim, ↑/↓ power, Space shoots.',
    displayOrder: 69,
    engineVersion: '1.0.0',
    width: POOL_W,
    height: POOL_H,
    inputBounds: { aMax: 1, xMax: 600, yMax: 600 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1400, 1625, 1850, 2190],
    params: {
      extraShots: { kind: 'int', min: 0, max: 10, def: 4, label: 'Spare shots per rack (beyond one per ball)' },
      maxPower: { kind: 'int', min: 600, max: 2000, def: 1350, label: 'Full-power cue speed (px/s)' },
      friction: { kind: 'int', min: 40, max: 300, def: 120, label: 'Cloth friction (px/s²)' },
    },
  },
  create: (seed, cfg) => new PoolShotSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'aim' || sim.phaseMs < 1000 || rng() < 0.85) return null;
    const c = sim.cue;
    const R = POOL_BALL_R;
    let best: { ux: number; uy: number; cost: number; dist: number } | null = null;
    for (const b of sim.balls) {
      if (b.potted) continue;
      for (const p of POOL_POCKETS) {
        const px = p.x - b.x;
        const py = p.y - b.y;
        const pl = Math.sqrt(px * px + py * py);
        const gx = b.x - (px / pl) * 2 * R;
        const gy = b.y - (py / pl) * 2 * R;
        const ax = gx - c.x;
        const ay = gy - c.y;
        const al = Math.sqrt(ax * ax + ay * ay);
        if (al < 1) continue;
        const ux = ax / al;
        const uy = ay / al;
        const cut = ux * (px / pl) + uy * (py / pl);
        if (cut < 0.35) continue;
        const g = sim.aimGuide(ux, uy);
        if (g.ball !== b) continue;
        const cost = al + pl * 1.2 + (1 - cut) * 400;
        if (!best || cost < best.cost) best = { ux, uy, cost, dist: al + pl };
      }
    }
    let ux: number;
    let uy: number;
    let len: number;
    if (best) {
      ux = best.ux;
      uy = best.uy;
      len = sportsClamp(40 + best.dist * 0.17, 40, POOL_MAX_DRAG);
    } else {
      const t = sim.balls.find((b) => !b.potted)!;
      const dx = t.x - c.x;
      const dy = t.y - c.y;
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      ux = dx / l;
      uy = dy / l;
      len = 130;
    }
    // human error: about ±1.2° of aim and ±10% of power
    const e = sportsNoise(rng) * 0.042;
    const rx = ux - uy * e;
    const ry = uy + ux * e;
    len *= 1 + sportsNoise(rng) * 0.2;
    return [1, sportsClamp(Math.round(POOL_DRAG_OFFSET - rx * len), 0, 600), sportsClamp(Math.round(POOL_DRAG_OFFSET - ry * len), 0, 600)];
  },
});
