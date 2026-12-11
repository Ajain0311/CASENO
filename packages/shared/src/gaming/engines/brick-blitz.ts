import { createSeededRng } from '../rng.js';
import {
  clampInt,
  clampNumber,
  pickBool,
  resolveDefaultTargetScore,
  sanitizeCompetitiveFields,
  type CompetitiveConfigFields,
} from '../competitive.js';
import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameValidationOutcome,
} from '../types.js';
import {
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  validatePaddleReplay,
  type PaddleSubmissionPayload,
} from './paddle-common.js';

export const BRICK_BLITZ_ENGINE_VERSION = '1.0.0';
export const BRICK_PADDLE_Y = 596;
export const BRICK_PADDLE_H = 14;
export const BRICK_COLS = 8;
export const BRICK_ROWS = 6;
export const BRICK_W = 54;
export const BRICK_H = 22;
export const BRICK_GAP = 4;
export const BRICK_LEFT = 10;
export const BRICK_TOP = 80;

export interface BrickBlitzConfig extends CompetitiveConfigFields {
  sessionDurationSeconds: number;
  paddleWidth: number;
  paddleSpeed: number;
  startLives: number;
  ballRadius: number;
  ballSpeed: number;
  ballSpeedStep: number;
  ballSpeedMax: number;
  maxLevels: number;
  brickFillPct: number;
  tougherBrickPct: number;
  comboCap: number;
  levelBonusScore: number;
  lifeBonusScore: number;
  soundEffectsEnabled: boolean;
  masterVolume: number;
}

const BASE_CONFIG: BrickBlitzConfig = {
  gameMode: 'COMPETITIVE',
  entryFeeOptions: [10, 20, 50, 100],
  defaultEntryFee: 50,
  targetScoreByFee: [1700, 2200, 2800, 3500],
  winMultiplier: 2,
  maxPayoutPerSession: 500,
  dailyNetWinCap: 2000,
  dailyEntryLimit: 20,
  sessionCooldown: 5,
  walletSettlementEnabled: false,
  sessionDurationSeconds: 150,
  paddleWidth: 84,
  paddleSpeed: 720,
  startLives: 3,
  ballRadius: 7,
  ballSpeed: 360,
  ballSpeedStep: 40,
  ballSpeedMax: 560,
  maxLevels: 6,
  brickFillPct: 88,
  tougherBrickPct: 22,
  comboCap: 4,
  levelBonusScore: 250,
  lifeBonusScore: 150,
  soundEffectsEnabled: true,
  masterVolume: 0.7,
};

export const BRICK_BLITZ_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, BrickBlitzConfig> = {
  easy: { ...BASE_CONFIG },
  medium: { ...BASE_CONFIG },
  hard: { ...BASE_CONFIG },
  expert: { ...BASE_CONFIG },
};

export const BRICK_BLITZ_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'brick-blitz',
  slug: 'brick-blitz',
  name: 'Brick Blitz',
  categorySlug: 'arcade',
  description:
    'Bounce the energy ball off your paddle to smash glowing brick walls. Keep the ball alive, chain hits for a combo and clear level after level.',
  instructions:
    'Drag or use the arrow keys to move the paddle. Where the ball hits the paddle steers its angle. Break every brick to clear a level; losing the ball costs a life.',
  accessibilityInfo: 'Supports mouse, touch and keyboard (Left/Right or A/D, P to pause).',
  displayOrder: 5,
  supportedDifficulties: ['medium'],
  engineVersion: BRICK_BLITZ_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export function sanitizeBrickBlitzConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty | string = 'medium',
): BrickBlitzConfig {
  const p = BRICK_BLITZ_DIFFICULTY_PRESETS[normalizeDifficultyLabel(difficulty)];
  const s = raw && typeof raw === 'object' ? raw : {};
  const ballSpeed = clampInt(s.ballSpeed, 200, 600, p.ballSpeed);
  return {
    ...sanitizeCompetitiveFields(s, p),
    sessionDurationSeconds: clampInt(s.sessionDurationSeconds, 30, 600, p.sessionDurationSeconds),
    paddleWidth: clampInt(s.paddleWidth, 40, 200, p.paddleWidth),
    paddleSpeed: clampInt(s.paddleSpeed, 200, 1400, p.paddleSpeed),
    startLives: clampInt(s.startLives, 1, 6, p.startLives),
    ballRadius: clampInt(s.ballRadius, 4, 14, p.ballRadius),
    ballSpeed,
    ballSpeedStep: clampInt(s.ballSpeedStep, 0, 120, p.ballSpeedStep),
    ballSpeedMax: Math.max(ballSpeed, clampInt(s.ballSpeedMax, 200, 700, p.ballSpeedMax)),
    maxLevels: clampInt(s.maxLevels, 1, 12, p.maxLevels),
    brickFillPct: clampInt(s.brickFillPct, 40, 100, p.brickFillPct),
    tougherBrickPct: clampInt(s.tougherBrickPct, 0, 80, p.tougherBrickPct),
    comboCap: clampInt(s.comboCap, 1, 8, p.comboCap),
    levelBonusScore: clampInt(s.levelBonusScore, 0, 5000, p.levelBonusScore),
    lifeBonusScore: clampInt(s.lifeBonusScore, 0, 3000, p.lifeBonusScore),
    soundEffectsEnabled: pickBool(s.soundEffectsEnabled, p.soundEffectsEnabled),
    masterVolume: Number(clampNumber(s.masterVolume, 0, 1, p.masterVolume).toFixed(2)),
  };
}

export interface Brick {
  col: number;
  row: number;
  hp: number;
  maxHp: number;
}

export interface BrickEvents {
  brickHit: Array<{ x: number; y: number; destroyed: boolean; earned: number }>;
  paddleHit: boolean;
  wallHit: boolean;
  lostBall: boolean;
  levelCleared: number;
}

const LAUNCHES: ReadonlyArray<readonly [number, number]> = [
  [-0.5, -0.8],
  [0.5, -0.8],
  [-0.3, -0.9],
  [0.3, -0.9],
];

export class BrickBlitzSim {
  elapsedMs = 0;
  score = 0;
  lives: number;
  level = 1;
  combo = 1;
  over = false;
  timeUp = false;
  cleared = false;
  paddleX = PADDLE_WIDTH / 2;
  targetX = PADDLE_WIDTH / 2;
  bx = PADDLE_WIDTH / 2;
  by = BRICK_PADDLE_Y - 8;
  vx = 0;
  vy = 0;
  bricks: Brick[] = [];
  bricksBroken = 0;
  private serveInMs = 700;
  private readonly rng: () => number;

  constructor(
    seed: string,
    private readonly cfg: BrickBlitzConfig,
  ) {
    this.rng = createSeededRng(`${seed}:brick`);
    this.lives = cfg.startLives;
    this.buildLevel();
    this.resetBall();
  }

  get serving(): boolean {
    return this.vx === 0 && this.vy === 0;
  }

  setTargetX(x: number): void {
    const half = this.cfg.paddleWidth / 2;
    this.targetX = Math.min(PADDLE_WIDTH - half, Math.max(half, Math.round(x * 10) / 10));
  }

  private speed(): number {
    return Math.min(this.cfg.ballSpeedMax, this.cfg.ballSpeed + (this.level - 1) * this.cfg.ballSpeedStep);
  }

  private buildLevel(): void {
    this.bricks = [];
    for (let row = 0; row < BRICK_ROWS; row += 1) {
      for (let col = 0; col < BRICK_COLS; col += 1) {
        if (this.rng() * 100 >= this.cfg.brickFillPct) continue;
        let hp = row < 2 ? 2 : 1;
        if (this.level > 1 && this.rng() * 100 < this.cfg.tougherBrickPct) hp += 1;
        this.bricks.push({ col, row, hp, maxHp: hp });
      }
    }
    if (this.bricks.length === 0) this.bricks.push({ col: 3, row: 2, hp: 1, maxHp: 1 });
  }

  private resetBall(): void {
    this.vx = 0;
    this.vy = 0;
    this.bx = this.paddleX;
    this.by = BRICK_PADDLE_Y - this.cfg.ballRadius - 1;
    this.serveInMs = 700;
    this.combo = 1;
  }

  private launch(): void {
    const d = LAUNCHES[Math.floor(this.rng() * LAUNCHES.length)]!;
    const len = Math.sqrt(d[0] * d[0] + d[1] * d[1]);
    const sp = this.speed();
    this.vx = (d[0] / len) * sp;
    this.vy = (d[1] / len) * sp;
  }

  private brickRect(b: Brick): { x: number; y: number } {
    return { x: BRICK_LEFT + b.col * (BRICK_W + BRICK_GAP), y: BRICK_TOP + b.row * (BRICK_H + BRICK_GAP) };
  }

  step(ms: number): BrickEvents {
    const ev: BrickEvents = { brickHit: [], paddleHit: false, wallHit: false, lostBall: false, levelCleared: 0 };
    if (this.over) return ev;
    const dt = ms / 1000;
    this.elapsedMs += ms;

    const maxMove = this.cfg.paddleSpeed * dt;
    const diff = this.targetX - this.paddleX;
    this.paddleX += Math.abs(diff) <= maxMove ? diff : Math.sign(diff) * maxMove;

    if (this.serving) {
      this.bx = this.paddleX;
      this.serveInMs -= ms;
      if (this.serveInMs <= 0) this.launch();
    } else {
      const sub = 2;
      for (let i = 0; i < sub && !this.over; i += 1) this.moveBall(dt / sub, ev);
    }

    if (!this.over) {
      if (this.elapsedMs >= this.cfg.sessionDurationSeconds * 1000) {
        this.over = true;
        this.timeUp = true;
        this.score += this.lives * this.cfg.lifeBonusScore;
      }
    }
    return ev;
  }

  private moveBall(dt: number, ev: BrickEvents): void {
    const r = this.cfg.ballRadius;
    this.bx += this.vx * dt;
    this.by += this.vy * dt;

    if (this.bx < r) {
      this.bx = r;
      this.vx = Math.abs(this.vx);
      ev.wallHit = true;
    } else if (this.bx > PADDLE_WIDTH - r) {
      this.bx = PADDLE_WIDTH - r;
      this.vx = -Math.abs(this.vx);
      ev.wallHit = true;
    }
    if (this.by < r) {
      this.by = r;
      this.vy = Math.abs(this.vy);
      ev.wallHit = true;
    }

    const half = this.cfg.paddleWidth / 2;
    if (
      this.vy > 0 &&
      this.by + r >= BRICK_PADDLE_Y &&
      this.by - r <= BRICK_PADDLE_Y + BRICK_PADDLE_H &&
      Math.abs(this.bx - this.paddleX) <= half + r
    ) {
      const off = Math.max(-1, Math.min(1, (this.bx - this.paddleX) / half));
      const dx = off * 0.95;
      const dy = -1;
      const len = Math.sqrt(dx * dx + dy * dy);
      const sp = this.speed();
      this.vx = (dx / len) * sp;
      this.vy = (dy / len) * sp;
      this.by = BRICK_PADDLE_Y - r;
      this.combo = 1;
      ev.paddleHit = true;
    }

    for (let i = 0; i < this.bricks.length; i += 1) {
      const b = this.bricks[i]!;
      const rect = this.brickRect(b);
      const cx = Math.max(rect.x, Math.min(this.bx, rect.x + BRICK_W));
      const cy = Math.max(rect.y, Math.min(this.by, rect.y + BRICK_H));
      const dx = this.bx - cx;
      const dy = this.by - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const overlapX = Math.min(this.bx + r - rect.x, rect.x + BRICK_W - (this.bx - r));
      const overlapY = Math.min(this.by + r - rect.y, rect.y + BRICK_H - (this.by - r));
      if (overlapX < overlapY) this.vx = this.bx < rect.x + BRICK_W / 2 ? -Math.abs(this.vx) : Math.abs(this.vx);
      else this.vy = this.by < rect.y + BRICK_H / 2 ? -Math.abs(this.vy) : Math.abs(this.vy);
      b.hp -= 1;
      let earned = 0;
      const destroyed = b.hp <= 0;
      if (destroyed) {
        earned = (BRICK_ROWS - b.row) * 10 * this.combo;
        this.score += earned;
        this.bricksBroken += 1;
        this.combo = Math.min(this.cfg.comboCap, this.combo + 1);
        this.bricks.splice(i, 1);
      } else {
        earned = 2;
        this.score += 2;
      }
      ev.brickHit.push({ x: rect.x + BRICK_W / 2, y: rect.y + BRICK_H / 2, destroyed, earned });
      break;
    }

    if (this.bricks.length === 0) {
      ev.levelCleared = this.level;
      this.score += this.cfg.levelBonusScore;
      if (this.level >= this.cfg.maxLevels) {
        this.over = true;
        this.cleared = true;
        this.score += this.lives * this.cfg.lifeBonusScore;
        return;
      }
      this.level += 1;
      this.buildLevel();
      this.resetBall();
      return;
    }

    if (this.by - r > PADDLE_HEIGHT) {
      this.lives -= 1;
      ev.lostBall = true;
      if (this.lives <= 0) this.over = true;
      else this.resetBall();
    }
  }
}

export function validateAndScoreBrickBlitz(
  seed: string,
  config: BrickBlitzConfig,
  payload: PaddleSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  return validatePaddleReplay({
    payload,
    sessionDurationSeconds: config.sessionDurationSeconds,
    authoritativeElapsedSeconds,
    target: resolveDefaultTargetScore(config),
    makeSim: () => new BrickBlitzSim(seed, config),
    summarize: (s) => {
      const sim = s as BrickBlitzSim;
      return { bricksBroken: sim.bricksBroken, level: sim.level, livesLeft: Math.max(0, sim.lives) };
    },
  });
}
