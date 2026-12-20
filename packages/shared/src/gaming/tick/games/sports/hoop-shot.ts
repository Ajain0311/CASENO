import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsBounceOffPoint, sportsBounceOffSegment, sportsClamp, sportsNoise, type SportsBody } from './physics.js';

export interface HoopShotConfig extends TickConfigBase {
  ballsPerRack: number;
  maxWind: number;
  hoopMoveFromRack: number;
  windFromRack: number;
  swishBonus: number;
}

export const HOOP_W = 420;
export const HOOP_H = 640;
export const HOOP_FLOOR = 604;
export const HOOP_BALL_R = 15;
export const HOOP_RIM_HALF = 30;
export const HOOP_RIM_R = 4;
/** Drag offsets are logged as `dx + HOOP_DRAG_OFFSET` so they stay non-negative integers. */
export const HOOP_DRAG_OFFSET = 500;
export const HOOP_POWER_K = 4.4;
export const HOOP_VMAX = 1300;
export const HOOP_GRAVITY = 1500;
const SUB = 4;

type Phase = 'ready' | 'flying' | 'settle';

/** Flick-to-shoot basketball: arcs, rim and backboard bounces, moving hoops and wind. */
export class HoopShotSim extends TickSimBase {
  phase: Phase = 'ready';
  ball: SportsBody = { x: 120, y: 520, vx: 0, vy: 0, r: HOOP_BALL_R };
  spotX = 120;
  spotY = 520;
  rack = 1;
  ballInRack = 0;
  rackMakes = 0;
  /** Horizontal wind acceleration (px/s²) for the current rack; shown on screen. */
  wind = 0;
  hoopBaseX = 320;
  hoopY = 250;
  hoopAmp = 0;
  hoopSpeed = 0;
  hoopPhase = 0;
  streak = 0;
  bestStreak = 0;
  makes = 0;
  shots = 0;
  swishes = 0;
  lastResult: 'none' | 'make' | 'swish' | 'miss' = 'none';
  private touched = false;
  private scored = false;
  private flightMs = 0;
  private settleMs = 0;
  private floorHit = false;
  /** Time the current ball has been waiting to be thrown. */
  readyMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: HoopShotConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:hoop-shot`);
    this.setupRack();
    this.placeBall();
  }

  get ballsPerRack(): number {
    return this.cfg.ballsPerRack;
  }

  /** The last ball of each rack is the double-value "money ball". */
  isMoneyBall(): boolean {
    return this.ballInRack === this.cfg.ballsPerRack - 1;
  }

  hoopX(atMs = this.elapsedMs): number {
    if (this.hoopAmp === 0) return this.hoopBaseX;
    return this.hoopBaseX + this.hoopAmp * detSin(this.hoopPhase + (atMs / 1000) * this.hoopSpeed);
  }

  backboardX(atMs = this.elapsedMs): number {
    return this.hoopX(atMs) + HOOP_RIM_HALF + 10;
  }

  isLongShot(): boolean {
    return this.hoopBaseX - this.spotX > 225;
  }

  private setupRack(): void {
    const r = this.rack;
    this.hoopY = 225 + Math.floor(this.rng() * 55);
    this.hoopBaseX = 300 + Math.floor(this.rng() * 30);
    this.hoopAmp = 0;
    this.hoopSpeed = 0;
    if (r >= this.cfg.hoopMoveFromRack) {
      this.hoopAmp = Math.min(55, 22 + (r - this.cfg.hoopMoveFromRack) * 8 + Math.floor(this.rng() * 14));
      this.hoopSpeed = 1.1 + Math.min(1.4, (r - this.cfg.hoopMoveFromRack) * 0.25) + Math.floor(this.rng() * 5) / 10;
      this.hoopPhase = Math.floor(this.rng() * 628) / 100;
      this.hoopBaseX = Math.min(HOOP_W - this.hoopAmp - HOOP_RIM_HALF - 22, this.hoopBaseX);
    }
    this.wind = 0;
    if (r >= this.cfg.windFromRack && this.rng() < 0.75) {
      const mag = Math.floor(this.cfg.maxWind * (0.35 + 0.65 * this.rng()));
      this.wind = this.rng() < 0.5 ? -mag : mag;
    }
    this.ballInRack = 0;
    this.rackMakes = 0;
    this.emit('rack', r, 0, this.wind);
  }

  private placeBall(): void {
    const far = this.rack >= 2 && this.rng() < 0.35;
    this.spotX = far ? 40 + Math.floor(this.rng() * 40) : 85 + Math.floor(this.rng() * 120);
    this.spotY = 480 + Math.floor(this.rng() * 80);
    this.ball = { x: this.spotX, y: this.spotY, vx: 0, vy: 0, r: HOOP_BALL_R };
    this.phase = 'ready';
    this.readyMs = 0;
  }

  /** Converts a logged drag to a launch velocity (identical for client preview and server). */
  velocityFromDrag(dx: number, dy: number): { vx: number; vy: number } {
    let vx = dx * HOOP_POWER_K;
    let vy = dy * HOOP_POWER_K;
    const sp = Math.sqrt(vx * vx + vy * vy);
    if (sp > HOOP_VMAX) {
      vx = (vx * HOOP_VMAX) / sp;
      vy = (vy * HOOP_VMAX) / sp;
    }
    return { vx, vy };
  }

  static validDrag(dx: number, dy: number): boolean {
    return dy <= -30 && dx * dx + dy * dy >= 40 * 40;
  }

  /** Wind-free, collision-free preview of the first `ms` of a throw (fair aiming aid). */
  previewPath(dx: number, dy: number, ms: number): { x: number; y: number }[] {
    const v = this.velocityFromDrag(dx, dy);
    const pts: { x: number; y: number }[] = [];
    let x = this.spotX;
    let y = this.spotY;
    let vx = v.vx;
    let vy = v.vy;
    const dt = 0.02;
    for (let t = 0; t < ms; t += 20) {
      vy += HOOP_GRAVITY * dt;
      x += vx * dt;
      y += vy * dt;
      pts.push({ x, y });
    }
    return pts;
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 1 || this.phase !== 'ready') return;
    const dx = x - HOOP_DRAG_OFFSET;
    const dy = y - HOOP_DRAG_OFFSET;
    if (!HoopShotSim.validDrag(dx, dy)) return;
    const v = this.velocityFromDrag(dx, dy);
    this.ball.vx = v.vx;
    this.ball.vy = v.vy;
    this.phase = 'flying';
    this.touched = false;
    this.scored = false;
    this.floorHit = false;
    this.flightMs = 0;
    this.shots += 1;
    this.emit('throw', this.ball.x, this.ball.y);
  }

  protected override update(ms: number): void {
    if (this.phase === 'settle') {
      this.settleMs += ms;
      this.integrate(ms);
      if (this.settleMs >= 450) this.nextBall();
      return;
    }
    if (this.phase === 'ready') {
      this.readyMs += ms;
      return;
    }
    if (this.phase !== 'flying') return;
    this.flightMs += ms;
    this.integrate(ms);
    const b = this.ball;
    const gone = b.x < -60 || b.x > HOOP_W + 60;
    if (this.floorHit || gone || this.flightMs > 4000) this.finishShot();
  }

  private integrate(ms: number): void {
    const dt = ms / 1000 / SUB;
    const b = this.ball;
    const hx = this.hoopX();
    const bbx = this.backboardX();
    const ry = this.hoopY;
    for (let s = 0; s < SUB; s += 1) {
      const prevY = b.y;
      b.vy += HOOP_GRAVITY * dt;
      if (this.phase === 'flying') b.vx += this.wind * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let hit = sportsBounceOffPoint(b, hx - HOOP_RIM_HALF, ry, HOOP_RIM_R, 0.5, 0.9);
      hit = Math.max(hit, sportsBounceOffPoint(b, hx + HOOP_RIM_HALF, ry, HOOP_RIM_R, 0.5, 0.9));
      if (hit > 60) {
        if (!this.touched || hit > 200) this.emit('rim', b.x, b.y, Math.round(hit));
        this.touched = true;
      }
      const board = sportsBounceOffSegment(b, bbx, ry - 92, bbx, ry + 14, 4, 0.62, 0.9);
      if (board > 60) {
        this.touched = true;
        this.emit('board', bbx, b.y, Math.round(board));
      }
      if (b.x < b.r) {
        b.x = b.r;
        if (b.vx < 0) b.vx = -b.vx * 0.5;
      }
      if (b.y > HOOP_FLOOR - b.r) {
        b.y = HOOP_FLOOR - b.r;
        if (b.vy > 0) {
          if (b.vy > 120) this.emit('floor', b.x, HOOP_FLOOR, Math.round(b.vy));
          b.vy = -b.vy * 0.55;
          b.vx *= 0.8;
        }
        if (this.phase === 'flying') this.floorHit = true;
      }
      if (
        this.phase === 'flying' &&
        !this.scored &&
        prevY < ry &&
        b.y >= ry &&
        b.vy > 0 &&
        b.x > hx - HOOP_RIM_HALF + HOOP_RIM_R &&
        b.x < hx + HOOP_RIM_HALF - HOOP_RIM_R
      ) {
        this.basket();
      }
    }
  }

  private basket(): void {
    this.scored = true;
    this.makes += 1;
    this.rackMakes += 1;
    this.streak += 1;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;
    const swish = !this.touched;
    if (swish) this.swishes += 1;
    const base = this.isLongShot() ? 30 : 20;
    const mult = this.streak >= 6 ? 3 : this.streak >= 3 ? 2 : 1;
    const money = this.isMoneyBall() ? 2 : 1;
    const pts = (base + (swish ? this.cfg.swishBonus : 0)) * mult * money;
    this.score += pts;
    this.lastResult = swish ? 'swish' : 'make';
    this.emit('score', this.hoopX(), this.hoopY, pts, swish ? 'SWISH!' : this.isLongShot() ? 'LONG SHOT' : '');
    if (this.streak === 3 || this.streak === 6) this.emit('streak', this.hoopX(), this.hoopY - 60, mult);
  }

  private finishShot(): void {
    if (!this.scored) {
      if (this.streak >= 3) this.emit('streakLost', this.ball.x, this.ball.y, this.streak);
      this.streak = 0;
      this.lastResult = 'miss';
      this.emit('miss', this.ball.x, this.ball.y);
    }
    this.phase = 'settle';
    this.settleMs = 0;
  }

  private nextBall(): void {
    this.ballInRack += 1;
    if (this.ballInRack >= this.cfg.ballsPerRack) {
      if (this.rackMakes === this.cfg.ballsPerRack) {
        const bonus = 50 + this.rack * 10;
        this.score += bonus;
        this.emit('perfectRack', HOOP_W / 2, 200, bonus);
      }
      this.rack += 1;
      this.setupRack();
    }
    this.placeBall();
  }

  summary(): Record<string, unknown> {
    return { shots: this.shots, makes: this.makes, swishes: this.swishes, bestStreak: this.bestStreak, rack: this.rack };
  }
}

export const HOOP_SHOT = defineTickGame<HoopShotConfig, HoopShotSim>({
  meta: {
    id: 'hoop-shot',
    name: 'Hoop Shot',
    category: 'sports',
    description:
      'Flick the ball toward the hoop and sink as many shots as you can. Swishes, streaks and the money ball pay extra — but watch the wind and the moving rim.',
    instructions:
      'Drag upward from anywhere and release to throw: the drag direction is the throw direction and its length is the power. A short guide shows the start of the arc (without wind). A clean swish earns a bonus, 3 and 6 makes in a row multiply your points, and the last ball of every rack is worth double. Later racks add wind and a moving hoop.',
    controls: 'Drag up and release (mouse or touch). Keyboard: arrows aim, Space throws.',
    displayOrder: 60,
    engineVersion: '1.0.0',
    width: HOOP_W,
    height: HOOP_H,
    inputBounds: { aMax: 1, xMax: 1000, yMax: 1000 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [950, 1120, 1228, 1420],
    params: {
      ballsPerRack: { kind: 'int', min: 3, max: 8, def: 5, label: 'Balls per rack' },
      maxWind: { kind: 'int', min: 0, max: 140, def: 90, label: 'Maximum wind (px/s²)' },
      windFromRack: { kind: 'int', min: 1, max: 10, def: 2, label: 'Wind starts at rack' },
      hoopMoveFromRack: { kind: 'int', min: 1, max: 10, def: 3, label: 'Hoop moves from rack' },
      swishBonus: { kind: 'int', min: 0, max: 30, def: 10, label: 'Swish bonus points' },
    },
  },
  create: (seed, cfg) => new HoopShotSim(seed, cfg),
  bot: (sim, rng) => {
    // A human needs a moment to line up each flick.
    if (sim.phase !== 'ready' || sim.readyMs < 1100 || rng() < 0.93) return null;
    // Aim for the rim centre with a fixed apex, compensating for wind and hoop motion.
    const apexAbove = 70 + rng() * 60;
    const rise = sim.spotY - sim.hoopY;
    const vy = -Math.sqrt(2 * HOOP_GRAVITY * (rise + apexAbove));
    const t = (-vy + Math.sqrt(vy * vy - 2 * HOOP_GRAVITY * rise)) / HOOP_GRAVITY;
    const tx = sim.hoopX(sim.elapsedMs + t * 1000) - 4;
    const vx = (tx - sim.spotX - 0.5 * sim.wind * t * t) / t;
    const skill = 20;
    const dx = Math.round(vx / HOOP_POWER_K + sportsNoise(rng) * skill);
    const dy = Math.round(vy / HOOP_POWER_K + sportsNoise(rng) * skill);
    return [1, sportsClamp(dx + HOOP_DRAG_OFFSET, 0, 1000), sportsClamp(dy + HOOP_DRAG_OFFSET, 0, 1000)];
  },
});
