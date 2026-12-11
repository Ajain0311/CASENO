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
  PADDLE_STEP_MS,
  PADDLE_WIDTH,
  validatePaddleReplay,
  type PaddleSubmissionPayload,
} from './paddle-common.js';

export const FRUIT_CATCH_ENGINE_VERSION = '1.0.0';
export const FRUIT_BASKET_Y = 590;
export const FRUIT_BASKET_H = 26;

export interface FruitCatchConfig extends CompetitiveConfigFields {
  sessionDurationSeconds: number;
  basketWidth: number;
  basketSpeed: number;
  startLives: number;
  missesPerLife: number;
  baseFallSpeed: number;
  waveSeconds: number;
  waveSpeedStep: number;
  spawnBaseMs: number;
  spawnMinMs: number;
  spawnStepMs: number;
  bombBasePct: number;
  bombMaxPct: number;
  goldenPct: number;
  comboEvery: number;
  comboCap: number;
  lifeBonusScore: number;
  soundEffectsEnabled: boolean;
  masterVolume: number;
}

const BASE_CONFIG: FruitCatchConfig = {
  gameMode: 'COMPETITIVE',
  entryFeeOptions: [10, 20, 50, 100],
  defaultEntryFee: 50,
  targetScoreByFee: [1400, 1800, 2200, 2800],
  winMultiplier: 2,
  maxPayoutPerSession: 500,
  dailyNetWinCap: 2000,
  dailyEntryLimit: 20,
  sessionCooldown: 5,
  walletSettlementEnabled: false,
  sessionDurationSeconds: 90,
  basketWidth: 92,
  basketSpeed: 560,
  startLives: 3,
  missesPerLife: 5,
  baseFallSpeed: 230,
  waveSeconds: 15,
  waveSpeedStep: 0.14,
  spawnBaseMs: 720,
  spawnMinMs: 260,
  spawnStepMs: 70,
  bombBasePct: 12,
  bombMaxPct: 32,
  goldenPct: 6,
  comboEvery: 5,
  comboCap: 5,
  lifeBonusScore: 150,
  soundEffectsEnabled: true,
  masterVolume: 0.7,
};

export const FRUIT_CATCH_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, FruitCatchConfig> = {
  easy: { ...BASE_CONFIG },
  medium: { ...BASE_CONFIG },
  hard: { ...BASE_CONFIG },
  expert: { ...BASE_CONFIG },
};

export const FRUIT_CATCH_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'fruit-catch',
  slug: 'fruit-catch',
  name: 'Fruit Catch',
  categorySlug: 'arcade',
  description:
    'Slide your basket to catch falling fruit, dodge the bombs and chain catches for a combo before the harvest timer ends.',
  instructions:
    'Drag or use the arrow keys to move the basket. Catch fruit for points, grab golden stars for a big bonus, avoid bombs, and do not let too many fruits drop.',
  accessibilityInfo: 'Supports mouse, touch and keyboard (Left/Right or A/D, P to pause).',
  displayOrder: 4,
  supportedDifficulties: ['medium'],
  engineVersion: FRUIT_CATCH_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export function sanitizeFruitCatchConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty | string = 'medium',
): FruitCatchConfig {
  const p = FRUIT_CATCH_DIFFICULTY_PRESETS[normalizeDifficultyLabel(difficulty)];
  const s = raw && typeof raw === 'object' ? raw : {};
  const spawnBaseMs = clampInt(s.spawnBaseMs, 300, 2500, p.spawnBaseMs);
  const bombBasePct = clampInt(s.bombBasePct, 0, 40, p.bombBasePct);
  return {
    ...sanitizeCompetitiveFields(s, p),
    sessionDurationSeconds: clampInt(s.sessionDurationSeconds, 30, 300, p.sessionDurationSeconds),
    basketWidth: clampInt(s.basketWidth, 50, 200, p.basketWidth),
    basketSpeed: clampInt(s.basketSpeed, 200, 1200, p.basketSpeed),
    startLives: clampInt(s.startLives, 1, 6, p.startLives),
    missesPerLife: clampInt(s.missesPerLife, 1, 20, p.missesPerLife),
    baseFallSpeed: clampInt(s.baseFallSpeed, 80, 600, p.baseFallSpeed),
    waveSeconds: clampInt(s.waveSeconds, 5, 60, p.waveSeconds),
    waveSpeedStep: Number(clampNumber(s.waveSpeedStep, 0, 0.5, p.waveSpeedStep).toFixed(2)),
    spawnBaseMs,
    spawnMinMs: Math.min(spawnBaseMs, clampInt(s.spawnMinMs, 150, 2000, p.spawnMinMs)),
    spawnStepMs: clampInt(s.spawnStepMs, 0, 300, p.spawnStepMs),
    bombBasePct,
    bombMaxPct: Math.max(bombBasePct, clampInt(s.bombMaxPct, 0, 60, p.bombMaxPct)),
    goldenPct: clampInt(s.goldenPct, 0, 30, p.goldenPct),
    comboEvery: clampInt(s.comboEvery, 1, 20, p.comboEvery),
    comboCap: clampInt(s.comboCap, 1, 8, p.comboCap),
    lifeBonusScore: clampInt(s.lifeBonusScore, 0, 3000, p.lifeBonusScore),
    soundEffectsEnabled: pickBool(s.soundEffectsEnabled, p.soundEffectsEnabled),
    masterVolume: Number(clampNumber(s.masterVolume, 0, 1, p.masterVolume).toFixed(2)),
  };
}

export type FruitKind = 'apple' | 'banana' | 'cherry' | 'golden' | 'bomb';
const FRUIT_VALUE: Record<FruitKind, number> = { apple: 10, banana: 15, cherry: 20, golden: 100, bomb: 0 };

export interface FruitItem {
  uid: number;
  kind: FruitKind;
  x: number;
  y: number;
  vy: number;
  r: number;
}

export interface FruitEvents {
  caught: Array<{ kind: FruitKind; x: number; y: number; earned: number; combo: number }>;
  bombHit: boolean;
  missed: number;
  lifeLost: boolean;
  newWave: number;
}

export class FruitCatchSim {
  readonly width = PADDLE_WIDTH;
  readonly height = PADDLE_HEIGHT;
  elapsedMs = 0;
  score = 0;
  lives: number;
  combo = 0;
  misses = 0;
  over = false;
  timeUp = false;
  basketX = PADDLE_WIDTH / 2;
  targetX = PADDLE_WIDTH / 2;
  items: FruitItem[] = [];
  caughtCount = 0;
  bombsHit = 0;
  private uid = 0;
  private spawnTimerMs = 500;
  private wave = 0;
  private readonly rng: () => number;

  constructor(
    seed: string,
    private readonly cfg: FruitCatchConfig,
  ) {
    this.rng = createSeededRng(`${seed}:fruit`);
    this.lives = cfg.startLives;
  }

  setTargetX(x: number): void {
    this.targetX = Math.min(PADDLE_WIDTH - 10, Math.max(10, Math.round(x * 10) / 10));
  }

  getWave(): number {
    return this.wave + 1;
  }

  multiplier(): number {
    return Math.min(this.cfg.comboCap, 1 + Math.floor(this.combo / this.cfg.comboEvery));
  }

  step(ms: number): FruitEvents {
    const ev: FruitEvents = { caught: [], bombHit: false, missed: 0, lifeLost: false, newWave: 0 };
    if (this.over) return ev;
    const dt = ms / 1000;
    this.elapsedMs += ms;

    const wave = Math.floor(this.elapsedMs / (this.cfg.waveSeconds * 1000));
    if (wave > this.wave) {
      this.wave = wave;
      ev.newWave = wave + 1;
    }

    const maxMove = this.cfg.basketSpeed * dt;
    const diff = this.targetX - this.basketX;
    this.basketX += Math.abs(diff) <= maxMove ? diff : Math.sign(diff) * maxMove;

    this.spawnTimerMs -= ms;
    while (this.spawnTimerMs <= 0) {
      this.spawn();
      this.spawnTimerMs += Math.max(this.cfg.spawnMinMs, this.cfg.spawnBaseMs - this.wave * this.cfg.spawnStepMs);
    }

    const half = this.cfg.basketWidth / 2;
    const top = FRUIT_BASKET_Y;
    const keep: FruitItem[] = [];
    for (const it of this.items) {
      it.y += it.vy * dt;
      const inBasket =
        it.y + it.r >= top && it.y - it.r <= top + FRUIT_BASKET_H && Math.abs(it.x - this.basketX) <= half + it.r * 0.4;
      if (inBasket) {
        if (it.kind === 'bomb') {
          this.lives -= 1;
          this.combo = 0;
          this.bombsHit += 1;
          ev.bombHit = true;
          ev.lifeLost = true;
        } else {
          this.combo += 1;
          const earned = FRUIT_VALUE[it.kind] * this.multiplier();
          this.score += earned;
          this.caughtCount += 1;
          ev.caught.push({ kind: it.kind, x: it.x, y: it.y, earned, combo: this.multiplier() });
        }
        continue;
      }
      if (it.y - it.r > PADDLE_HEIGHT) {
        if (it.kind !== 'bomb') {
          this.combo = 0;
          this.misses += 1;
          ev.missed += 1;
          if (this.misses % this.cfg.missesPerLife === 0) {
            this.lives -= 1;
            ev.lifeLost = true;
          }
        }
        continue;
      }
      keep.push(it);
    }
    this.items = keep;

    if (this.lives <= 0) {
      this.over = true;
    } else if (this.elapsedMs >= this.cfg.sessionDurationSeconds * 1000) {
      this.over = true;
      this.timeUp = true;
      this.score += this.lives * this.cfg.lifeBonusScore;
    }
    return ev;
  }

  private spawn(): void {
    const r = this.rng();
    const bombPct = Math.min(this.cfg.bombMaxPct, this.cfg.bombBasePct + this.wave * 3);
    let kind: FruitKind;
    if (r * 100 < bombPct) kind = 'bomb';
    else if (r * 100 < bombPct + this.cfg.goldenPct) kind = 'golden';
    else {
      const f = this.rng();
      kind = f < 0.5 ? 'apple' : f < 0.82 ? 'banana' : 'cherry';
    }
    const x = 28 + this.rng() * (PADDLE_WIDTH - 56);
    const speed =
      (this.cfg.baseFallSpeed * (1 + this.cfg.waveSpeedStep * this.wave) + this.rng() * 70) * (kind === 'golden' ? 1.25 : 1);
    this.uid += 1;
    this.items.push({ uid: this.uid, kind, x, y: -20, vy: speed, r: 18 });
  }
}

export function validateAndScoreFruitCatch(
  seed: string,
  config: FruitCatchConfig,
  payload: PaddleSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  return validatePaddleReplay({
    payload,
    sessionDurationSeconds: config.sessionDurationSeconds,
    authoritativeElapsedSeconds,
    target: resolveDefaultTargetScore(config),
    makeSim: () => new FruitCatchSim(seed, config),
    summarize: (s) => {
      const sim = s as FruitCatchSim;
      return { caught: sim.caughtCount, bombsHit: sim.bombsHit, livesLeft: Math.max(0, sim.lives) };
    },
  });
}
export { PADDLE_STEP_MS as FRUIT_STEP_MS };
