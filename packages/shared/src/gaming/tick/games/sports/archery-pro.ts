import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsClamp, sportsNoise } from './physics.js';

export interface ArcheryProConfig extends TickConfigBase {
  ends: number;
  maxWind: number;
  movingFromEnd: number;
  gravity: number;
}

export const ARCH_W = 640;
export const ARCH_H = 400;
export const ARCH_GROUND = 352;
/** Arrow nock position (launch point). */
export const ARCH_BOW_X = 96;
export const ARCH_BOW_Y = 250;
/** Logged draw vectors are `v + ARCH_DRAW_OFFSET` so they stay non-negative. */
export const ARCH_DRAW_OFFSET = 300;
export const ARCH_MAX_DRAW = 150;
export const ARCH_POWER_K = 6;
/** Target face radius (10 rings of 6 px). */
export const ARCH_FACE_R = 60;
export const ARCH_RING = 6;

type Phase = 'aim' | 'flight' | 'result' | 'between';

export interface ArcheryArrow {
  /** Offset from the target centre at impact (vertical), or null when it missed. */
  dy: number | null;
  ring: number;
  gx: number;
}

/** Side-view archery: draw, aim and release under gravity and a seeded wind; moving targets later on. */
export class ArcheryProSim extends TickSimBase {
  phase: Phase = 'aim';
  endNo = 1;
  arrowInEnd = 0;
  targetX = 420;
  targetBaseY = 230;
  targetAmp = 0;
  targetSpeed = 0;
  targetPhase = 0;
  windX = 0;
  windY = 0;
  arrow = { x: ARCH_BOW_X, y: ARCH_BOW_Y, vx: 0, vy: 0 };
  arrows: ArcheryArrow[] = [];
  endScore = 0;
  tens = 0;
  xs = 0;
  hits = 0;
  shots = 0;
  phaseMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: ArcheryProConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:archery-pro`);
    this.setupEnd();
  }

  get totalEnds(): number {
    return this.cfg.ends;
  }

  get g(): number {
    return this.cfg.gravity;
  }

  targetY(atMs = this.elapsedMs): number {
    if (this.targetAmp === 0) return this.targetBaseY;
    return this.targetBaseY + this.targetAmp * detSin(this.targetPhase + (atMs / 1000) * this.targetSpeed);
  }

  isMoving(): boolean {
    return this.targetAmp > 0;
  }

  private setupEnd(): void {
    const e = this.endNo;
    const span = Math.min(1, (e - 1) / Math.max(1, this.cfg.ends - 1));
    this.targetX = Math.round(360 + span * 150 + this.rng() * 70);
    this.targetBaseY = 205 + Math.floor(this.rng() * 50);
    this.targetAmp = 0;
    if (e >= this.cfg.movingFromEnd) {
      this.targetAmp = 25 + Math.floor(this.rng() * 30);
      this.targetSpeed = 1.2 + this.rng() * 1.1;
      this.targetPhase = Math.floor(this.rng() * 628) / 100;
    }
    const wmax = this.cfg.maxWind * (0.3 + 0.7 * span);
    this.windX = e === 1 ? 0 : Math.round((this.rng() * 2 - 1) * wmax);
    this.windY = e === 1 ? 0 : Math.round((this.rng() * 2 - 1) * wmax * 0.6);
    this.arrowInEnd = 0;
    this.arrows = [];
    this.endScore = 0;
    this.phase = 'aim';
    this.resetArrow();
    this.emit('end', e, 0, 0);
  }

  private resetArrow(): void {
    this.arrow = { x: ARCH_BOW_X, y: ARCH_BOW_Y, vx: 0, vy: 0 };
  }

  /** Launch velocity for a draw vector (direction of flight; length = draw). */
  velocityFromDraw(dx: number, dy: number): { vx: number; vy: number } {
    let len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-6) return { vx: 0, vy: 0 };
    const k = Math.min(len, ARCH_MAX_DRAW) / len;
    len = Math.min(len, ARCH_MAX_DRAW);
    return { vx: dx * k * ARCH_POWER_K, vy: dy * k * ARCH_POWER_K };
  }

  static validDraw(dx: number, dy: number): boolean {
    return dx > 20 && dx * dx + dy * dy >= 45 * 45;
  }

  /** Short wind-free preview of the launch (fair aiming aid shown to everyone). */
  previewPath(dx: number, dy: number, ms: number): { x: number; y: number }[] {
    const v = this.velocityFromDraw(dx, dy);
    const out: { x: number; y: number }[] = [];
    let x = ARCH_BOW_X;
    let y = ARCH_BOW_Y;
    let vx = v.vx;
    let vy = v.vy;
    for (let t = 0; t < ms; t += 20) {
      vy += this.cfg.gravity * 0.02;
      x += vx * 0.02;
      y += vy * 0.02;
      out.push({ x, y });
    }
    return out;
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 1 || this.phase !== 'aim') return;
    const dx = x - ARCH_DRAW_OFFSET;
    const dy = y - ARCH_DRAW_OFFSET;
    if (!ArcheryProSim.validDraw(dx, dy)) return;
    const v = this.velocityFromDraw(dx, dy);
    this.resetArrow();
    this.arrow.vx = v.vx;
    this.arrow.vy = v.vy;
    this.phase = 'flight';
    this.phaseMs = 0;
    this.shots += 1;
    this.emit('loose', ARCH_BOW_X, ARCH_BOW_Y, Math.round(Math.sqrt(v.vx * v.vx + v.vy * v.vy)));
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    if (this.phase === 'flight') this.fly(ms);
    else if (this.phase === 'result' && this.phaseMs >= 700) this.nextArrow();
    else if (this.phase === 'between' && this.phaseMs >= 1300) {
      this.endNo += 1;
      this.setupEnd();
    }
  }

  private fly(ms: number): void {
    const a = this.arrow;
    const sub = 4;
    const dt = ms / 1000 / sub;
    for (let s = 0; s < sub; s += 1) {
      const px = a.x;
      const py = a.y;
      a.vx += this.windX * dt;
      a.vy += (this.cfg.gravity + this.windY) * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (px < this.targetX && a.x >= this.targetX) {
        const f = (this.targetX - px) / (a.x - px);
        const hy = py + (a.y - py) * f;
        const off = hy - this.targetY();
        const ad = off < 0 ? -off : off;
        if (ad <= ARCH_FACE_R) {
          this.hitTarget(Math.round(off * 10) / 10, ad);
          return;
        }
      }
      if (a.y >= ARCH_GROUND || a.x > ARCH_W + 40 || a.x < -40 || a.y < -400 || this.phaseMs > 4000) {
        this.miss();
        return;
      }
    }
  }

  private hitTarget(off: number, ad: number): void {
    const ring = Math.max(1, 10 - Math.floor(ad / ARCH_RING));
    const isX = ad <= ARCH_RING / 2;
    let pts = ring * 10 + (isX ? 5 : 0);
    if (this.isMoving()) pts = Math.floor((pts * 3) / 2);
    this.score += pts;
    this.endScore += pts;
    this.hits += 1;
    if (ring === 10) this.tens += 1;
    if (isX) this.xs += 1;
    this.arrow.x = this.targetX;
    this.arrow.y = this.targetY() + off;
    this.arrows.push({ dy: off, ring, gx: 0 });
    this.emit('hit', this.targetX, this.arrow.y, pts, isX ? 'X' : String(ring));
    this.phase = 'result';
    this.phaseMs = 0;
  }

  private miss(): void {
    const gx = Math.round(sportsClamp(this.arrow.x, 0, ARCH_W));
    this.arrows.push({ dy: null, ring: 0, gx });
    this.arrow.y = Math.min(this.arrow.y, ARCH_GROUND);
    this.emit('miss', gx, ARCH_GROUND);
    this.phase = 'result';
    this.phaseMs = 0;
  }

  private nextArrow(): void {
    this.arrowInEnd += 1;
    if (this.arrowInEnd >= 3) {
      const all9 = this.arrows.every((r) => r.ring >= 9);
      if (all9) {
        this.score += 40;
        this.endScore += 40;
        this.emit('perfect', this.targetX, this.targetY(), 40);
      }
      this.emit('endDone', 0, 0, this.endScore);
      if (this.endNo >= this.cfg.ends) {
        this.end();
        return;
      }
      this.phase = 'between';
      this.phaseMs = 0;
      return;
    }
    this.phase = 'aim';
    this.resetArrow();
  }

  /** Where a draw would cross the target plane, including wind. Used only by the reference bot. */
  botImpactOffset(dx: number, dy: number): { off: number; tMs: number } | null {
    const v = this.velocityFromDraw(dx, dy);
    let x = ARCH_BOW_X;
    let y = ARCH_BOW_Y;
    let vx = v.vx;
    let vy = v.vy;
    const dt = 0.005;
    for (let t = 0; t < 4; t += dt) {
      const px = x;
      const py = y;
      vx += this.windX * dt;
      vy += (this.cfg.gravity + this.windY) * dt;
      x += vx * dt;
      y += vy * dt;
      if (px < this.targetX && x >= this.targetX) {
        const tMs = this.elapsedMs + t * 1000;
        return { off: py + ((y - py) * (this.targetX - px)) / (x - px) - this.targetY(tMs), tMs };
      }
      if (y > ARCH_GROUND) return null;
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { ends: this.endNo, arrows: this.shots, hits: this.hits, tens: this.tens, xs: this.xs };
  }
}

export const ARCHERY_PRO = defineTickGame<ArcheryProConfig, ArcheryProSim>({
  meta: {
    id: 'archery-pro',
    name: 'Archery Pro',
    category: 'sports',
    description:
      'Draw, aim and loose at a ten-ring target across the field. Read the wind, judge the drop and track moving targets for the big points.',
    instructions:
      'Press anywhere and drag back (away from the target) to draw the bow; the arrow flies opposite to your drag and a longer draw shoots harder. Release to loose. Arrows drop with gravity and drift with the wind shown at the top. Rings score 1–10 (×10), the inner X earns +5, moving targets pay ×1.5 and an end of three 9+ arrows earns a bonus.',
    controls: 'Drag back and release (mouse or touch). Keyboard: arrows adjust the draw, Space looses.',
    displayOrder: 62,
    engineVersion: '1.0.0',
    width: ARCH_W,
    height: ARCH_H,
    inputBounds: { aMax: 1, xMax: 600, yMax: 600 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [8905, 9094, 9147, 9288],
    params: {
      ends: { kind: 'int', min: 4, max: 12, def: 8, label: 'Ends (3 arrows each)' },
      maxWind: { kind: 'int', min: 0, max: 160, def: 110, label: 'Maximum wind (px/s²)' },
      movingFromEnd: { kind: 'int', min: 1, max: 13, def: 4, label: 'Moving target from end' },
      gravity: { kind: 'int', min: 300, max: 800, def: 520, label: 'Gravity (px/s²)' },
    },
  },
  create: (seed, cfg) => new ArcheryProSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'aim' || sim.phaseMs < 1200 || rng() < 0.9) return null;
    // Binary-search the vertical draw for a fixed draw length, then add human error.
    const dx = 132;
    let lo = -140;
    let hi = 60;
    for (let i = 0; i < 18; i += 1) {
      const mid = (lo + hi) / 2;
      const r = sim.botImpactOffset(dx, mid);
      if (!r || r.off > 0) hi = mid;
      else lo = mid;
    }
    const dy = (lo + hi) / 2 + sportsNoise(rng) * 12;
    const ddx = dx + sportsNoise(rng) * 14;
    return [1, Math.round(ARCH_DRAW_OFFSET + ddx), sportsClamp(Math.round(ARCH_DRAW_OFFSET + dy), 0, 600)];
  },
});
