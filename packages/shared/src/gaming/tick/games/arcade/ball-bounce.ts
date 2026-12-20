import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface BallBounceConfig extends TickConfigBase {
  startSpeed: number;
  maxSpeed: number;
  speedRampPerSecond: number;
  bounceVelocity: number;
  springVelocity: number;
  steerSpeed: number;
  lives: number;
  springChancePct: number;
  crumbleChanceMaxPct: number;
}

export const BALL_BOUNCE_W = 640;
export const BALL_BOUNCE_H = 360;
export const BALL_BOUNCE_R = 12;
export const BALL_BOUNCE_PLAT_H = 16;
export const BALL_BOUNCE_GRAVITY = 1500;
/** Input actions: steer with keys (x: 0 left, 1 none, 2 right) or toward a target screen x. */
export const BALL_BOUNCE_ACTION = { keys: 0, target: 1 } as const;

export type BallBounceKind = 'normal' | 'spring' | 'crumble';

export interface BallBouncePlatform {
  id: number;
  x: number;
  y: number;
  w: number;
  kind: BallBounceKind;
  /** Sim time a crumbling platform was first bounced on (-1 = intact). */
  crackedMs: number;
  broken: boolean;
  visited: boolean;
}

export interface BallBounceGem {
  id: number;
  x: number;
  y: number;
  taken: boolean;
}

const CRUMBLE_MS = 380;

/** Side-scrolling bouncer: the ball bounces by itself, you steer it onto the platforms rushing in. */
export class BallBounceSim extends TickSimBase {
  ballX = 200;
  ballY = 120;
  vx = 0;
  vy = 0;
  speed: number;
  dist = 0;
  lives: number;
  platforms: BallBouncePlatform[] = [];
  gems: BallBounceGem[] = [];
  gemsTaken = 0;
  landings = 0;
  falls = 0;
  /** -1 / 0 / 1 while steering with keys. */
  steer = 0;
  /** Target screen x while steering by drag, or -1. */
  targetX = -1;
  /** Sim time of the last respawn (brief grace + client blink). */
  respawnMs = -10_000;
  readonly meter = new ArcadeInputMeter();
  private nextId = 1;
  private distPoints = 0;
  private lastY = 250;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: BallBounceConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ball-bounce`);
    this.speed = cfg.startSpeed;
    this.lives = cfg.lives;
    this.platforms.push({ id: this.nextId++, x: 40, y: 250, w: 420, kind: 'normal', crackedMs: -1, broken: false, visited: true });
    while (this.lastEdge() < BALL_BOUNCE_W + 300) this.spawn();
  }

  private lastEdge(): number {
    const p = this.platforms[this.platforms.length - 1]!;
    return p.x + p.w;
  }

  /** 0 → 1 difficulty over the first ~100 seconds. */
  difficulty(): number {
    return Math.min(1, this.elapsedMs / 100_000);
  }

  private spawn(): void {
    const k = this.difficulty();
    const prev = this.platforms[this.platforms.length - 1]!;
    const gap = Math.round(40 + this.rng() * (50 + 70 * k));
    const w = Math.round(150 - 60 * k + this.rng() * (90 - 40 * k));
    const prevSpring = prev.kind === 'spring';
    const up = prevSpring ? 200 : 105;
    const y = Math.round(Math.max(90, Math.min(310, prev.y - up + this.rng() * (up + 110))));
    const roll = this.rng() * 100;
    let kind: BallBounceKind = 'normal';
    if (roll < this.cfg.springChancePct) kind = 'spring';
    else if (roll < this.cfg.springChancePct + this.cfg.crumbleChanceMaxPct * k) kind = 'crumble';
    const x = prev.x + prev.w + gap;
    this.platforms.push({ id: this.nextId++, x, y, w, kind, crackedMs: -1, broken: false, visited: false });
    this.lastY = y;
    if (this.rng() < 0.45) {
      const n = 1 + Math.floor(this.rng() * 3);
      const high = kind === 'spring' ? 220 : 95;
      for (let i = 0; i < n; i += 1) {
        const gx = x + w / 2 + (i - (n - 1) / 2) * 30;
        const gy = Math.max(26, y - high - (i === (n - 1) / 2 ? 12 : 0));
        this.gems.push({ id: this.nextId++, x: Math.round(gx), y: Math.round(gy), taken: false });
      }
    }
  }

  input(a: number, x: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over) return;
    if (a === BALL_BOUNCE_ACTION.keys) {
      this.targetX = -1;
      this.steer = x <= 0 ? -1 : x >= 2 ? 1 : 0;
    } else if (a === BALL_BOUNCE_ACTION.target) {
      this.steer = 0;
      this.targetX = Math.max(BALL_BOUNCE_R, Math.min(BALL_BOUNCE_W - BALL_BOUNCE_R, x));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    this.speed = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + (this.cfg.speedRampPerSecond * this.elapsedMs) / 1000);
    const dx = this.speed * dt;
    this.dist += dx;
    for (const p of this.platforms) p.x -= dx;
    for (const g of this.gems) g.x -= dx;
    while (this.platforms.length && this.platforms[0]!.x + this.platforms[0]!.w < -40) this.platforms.shift();
    while (this.gems.length && this.gems[0]!.x < -40) this.gems.shift();
    while (this.lastEdge() < BALL_BOUNCE_W + 300) this.spawn();

    // distance points: 1 per 50 px
    const dp = Math.floor(this.dist / 50);
    if (dp > this.distPoints) {
      this.score += dp - this.distPoints;
      this.distPoints = dp;
    }

    // crumbling platforms give way shortly after the first bounce
    for (const p of this.platforms) {
      if (p.kind === 'crumble' && p.crackedMs >= 0 && !p.broken && this.elapsedMs - p.crackedMs >= CRUMBLE_MS) {
        p.broken = true;
        this.emit('crumble', Math.round(p.x + p.w / 2), p.y, Math.round(p.w));
      }
    }

    // steering
    let want = this.steer * this.cfg.steerSpeed;
    if (this.targetX >= 0) {
      const d = this.targetX - this.ballX;
      want = Math.max(-this.cfg.steerSpeed, Math.min(this.cfg.steerSpeed, d * 8));
    }
    this.vx += (want - this.vx) * Math.min(1, dt * 12);
    this.ballX = Math.max(BALL_BOUNCE_R, Math.min(BALL_BOUNCE_W - BALL_BOUNCE_R, this.ballX + this.vx * dt));

    // vertical motion + landing
    const prevBottom = this.ballY + BALL_BOUNCE_R;
    this.vy = Math.min(900, this.vy + BALL_BOUNCE_GRAVITY * dt);
    this.ballY += this.vy * dt;
    const bottom = this.ballY + BALL_BOUNCE_R;
    if (this.vy > 0) {
      for (const p of this.platforms) {
        if (p.broken) continue;
        if (this.ballX < p.x - BALL_BOUNCE_R * 0.6 || this.ballX > p.x + p.w + BALL_BOUNCE_R * 0.6) continue;
        if (prevBottom <= p.y + 2 && bottom >= p.y) {
          this.land(p);
          break;
        }
      }
    }

    // gems
    for (const g of this.gems) {
      if (g.taken) continue;
      const ddx = g.x - this.ballX;
      const ddy = g.y - this.ballY;
      if (ddx * ddx + ddy * ddy <= (BALL_BOUNCE_R + 11) * (BALL_BOUNCE_R + 11)) {
        g.taken = true;
        this.gemsTaken += 1;
        this.score += 15;
        this.emit('gem', g.x, g.y, 15);
      }
    }

    if (this.ballY - BALL_BOUNCE_R > BALL_BOUNCE_H + 20) this.fall();
  }

  private land(p: BallBouncePlatform): void {
    this.ballY = p.y - BALL_BOUNCE_R;
    const spring = p.kind === 'spring';
    this.vy = -(spring ? this.cfg.springVelocity : this.cfg.bounceVelocity);
    if (p.kind === 'crumble' && p.crackedMs < 0) p.crackedMs = this.elapsedMs;
    let pts = 0;
    if (!p.visited) {
      p.visited = true;
      this.landings += 1;
      pts = spring ? 8 : 5;
      this.score += pts;
    }
    this.emit(spring ? 'spring' : 'bounce', Math.round(this.ballX), p.y, pts, p.kind);
  }

  private fall(): void {
    this.lives -= 1;
    this.falls += 1;
    this.emit('fall', Math.round(this.ballX), BALL_BOUNCE_H, this.lives);
    if (this.lives <= 0) {
      this.end();
      return;
    }
    // respawn above the first solid platform that is comfortably on screen
    let best: BallBouncePlatform | null = null;
    for (const p of this.platforms) {
      if (p.broken || p.kind === 'crumble') continue;
      if (p.x + p.w < 120) continue;
      best = p;
      break;
    }
    const p = best ?? this.platforms[0]!;
    this.ballX = Math.max(BALL_BOUNCE_R, Math.min(BALL_BOUNCE_W - BALL_BOUNCE_R, Math.max(p.x + 40, Math.min(p.x + p.w - 20, 200))));
    this.ballY = Math.max(30, p.y - 140);
    this.vx = 0;
    this.vy = 0;
    this.targetX = -1;
    this.steer = 0;
    this.respawnMs = this.elapsedMs;
    this.emit('respawn', Math.round(this.ballX), Math.round(this.ballY));
  }

  summary(): Record<string, unknown> {
    return { distance: Math.round(this.dist), gems: this.gemsTaken, platforms: this.landings, falls: this.falls };
  }
}

// ---------------- reference bot (verification only) ----------------

function ballBounceBot(sim: BallBounceSim, rng: () => number): [number, number] | null {
  if (sim.over || sim.elapsedMs % 100 !== 0 || !sim.meter.room(sim.elapsedMs)) return null;
  const g = BALL_BOUNCE_GRAVITY;
  let bestX = 260;
  let bestScore = -Infinity;
  let fallbackX = 260;
  let fallbackGap = Infinity;
  for (const p of sim.platforms) {
    if (p.broken || (p.kind === 'crumble' && p.crackedMs >= 0)) continue;
    const drop = p.y - BALL_BOUNCE_R - sim.ballY;
    // time until the ball (on its current arc) comes down to this platform's top
    const disc = sim.vy * sim.vy + 2 * g * drop;
    if (disc < 0) continue;
    const t = (-sim.vy + Math.sqrt(disc)) / g;
    if (t <= 0) continue;
    const left = p.x - sim.speed * t;
    const right = p.x + p.w - sim.speed * t;
    if (right < 30 || left > 620) continue;
    const span = right - left;
    const want = Math.max(left + span * 0.3, Math.min(right - span * 0.3, 260));
    const reach = 210 * t;
    const gap = Math.abs(want - sim.ballX) - reach;
    if (gap < fallbackGap) {
      fallbackGap = gap;
      fallbackX = want;
    }
    if (gap > 0) continue;
    let score = -t * 40 - Math.abs(want - sim.ballX) * 0.05;
    if (p.kind === 'spring') score += 10;
    if (!p.visited) score += 20;
    if (score > bestScore) {
      bestScore = score;
      bestX = want;
    }
  }
  if (bestScore === -Infinity) bestX = fallbackX;
  // casual hand: aim error and an occasional distracted moment
  if (rng() < 0.12) return null;
  const aim = Math.round(bestX + (rng() - 0.5) * 50);
  const x = Math.max(0, Math.min(BALL_BOUNCE_W, Math.round(aim / 8) * 8));
  if (Math.abs(x - sim.targetX) < 8) return null;
  return [BALL_BOUNCE_ACTION.target, x];
}

export const BALL_BOUNCE = defineTickGame<BallBounceConfig, BallBounceSim>({
  meta: {
    id: 'ball-bounce',
    name: 'Ball Bounce',
    category: 'arcade',
    description:
      'A springy ball bounces on its own across a scrolling jungle of floating slabs. Steer it onto the next platform, ride springs up to gem clusters and get off crumbling stone before it gives way.',
    instructions:
      'Hold left/right (arrow keys or A/D) or drag across the screen to steer — the ball bounces by itself. You score 1 point per 5 m travelled, 5 for each new platform (8 for springs) and 15 per gem. Crumbling slabs break shortly after a bounce. Falling off the bottom costs a life; the run ends with no lives left.',
    controls: 'Drag, hold arrow keys or A/D to steer.',
    displayOrder: 13,
    engineVersion: '1.0.0',
    width: BALL_BOUNCE_W,
    height: BALL_BOUNCE_H,
    inputBounds: { aMax: 1, xMax: BALL_BOUNCE_W, yMax: 0 },
    // max 240 s: drag-steered inputs carry x, so this keeps the worst-case payload under the API budget
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [3179, 3222, 3300, 3467],
    params: {
      startSpeed: { kind: 'int', min: 80, max: 240, def: 130, label: 'Starting scroll speed (px/s)' },
      maxSpeed: { kind: 'int', min: 150, max: 400, def: 270, label: 'Top scroll speed (px/s)' },
      speedRampPerSecond: { kind: 'num', min: 0, max: 4, def: 1.4, label: 'Speed gain per second' },
      bounceVelocity: { kind: 'int', min: 520, max: 720, def: 640, label: 'Bounce strength (px/s)' },
      springVelocity: { kind: 'int', min: 750, max: 1050, def: 900, label: 'Spring strength (px/s)' },
      steerSpeed: { kind: 'int', min: 150, max: 320, def: 230, label: 'Steering speed (px/s)' },
      lives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
      springChancePct: { kind: 'int', min: 0, max: 30, def: 12, label: 'Spring platform chance (%)' },
      crumbleChanceMaxPct: { kind: 'int', min: 0, max: 50, def: 32, label: 'Crumbling platform chance at full difficulty (%)' },
    },
  },
  create: (seed, cfg) => new BallBounceSim(seed, cfg),
  bot: ballBounceBot,
});
