import { detCos, detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsClamp, sportsNoise } from './physics.js';

export interface DartsProConfig extends TickConfigBase {
  rounds: number;
  baseSway: number;
  swayGrowth: number;
  targetNumberBonus: boolean;
}

export const DARTS_W = 420;
export const DARTS_H = 640;
export const DARTS_CX = 210;
export const DARTS_CY = 282;
/** Board radii (logical px): inner bull, outer bull, treble in/out, double in/out. */
export const DARTS_RINGS = { bull: 8, outerBull: 18, trebleIn: 96, trebleOut: 108, doubleIn: 156, doubleOut: 170 } as const;
/** Clockwise from the top. */
export const DARTS_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5] as const;
const SEG_RAD = (Math.PI * 2) / 20;

/** Boundary unit vectors (screen coords, y down) between segment k-1 and k. Deterministic table trig. */
export const DARTS_BOUNDS: { x: number; y: number }[] = Array.from({ length: 20 }, (_, k) => {
  const th = -SEG_RAD / 2 + k * SEG_RAD;
  return { x: detSin(th), y: -detCos(th) };
});

export interface DartsHit {
  x: number;
  y: number;
  number: number;
  /** 0 miss, 1 single, 2 double, 3 treble, 25 outer bull, 50 bull */
  ring: number;
  points: number;
  bonus: boolean;
}

const cross = (a: { x: number; y: number }, x: number, y: number) => a.x * y - a.y * x;

/** Score of a landing point on the board (no bonuses). */
export function dartsScoreAt(x: number, y: number): { number: number; ring: number; base: number } {
  const dx = x - DARTS_CX;
  const dy = y - DARTS_CY;
  const r = Math.sqrt(dx * dx + dy * dy);
  if (r <= DARTS_RINGS.bull) return { number: 25, ring: 50, base: 50 };
  if (r <= DARTS_RINGS.outerBull) return { number: 25, ring: 25, base: 25 };
  if (r > DARTS_RINGS.doubleOut) return { number: 0, ring: 0, base: 0 };
  let seg = 0;
  for (let k = 0; k < 20; k += 1) {
    const a = DARTS_BOUNDS[k]!;
    const b = DARTS_BOUNDS[(k + 1) % 20]!;
    if (cross(a, dx, dy) >= 0 && cross(b, dx, dy) < 0) {
      seg = k;
      break;
    }
  }
  const n = DARTS_ORDER[seg]!;
  if (r >= DARTS_RINGS.doubleIn) return { number: n, ring: 2, base: n * 2 };
  if (r >= DARTS_RINGS.trebleIn && r <= DARTS_RINGS.trebleOut) return { number: n, ring: 3, base: n * 3 };
  return { number: n, ring: 1, base: n };
}

/** Centre of a ring area of a number (used by the reference bot). */
export function dartsAimPoint(n: number, radius: number): { x: number; y: number } {
  const k = DARTS_ORDER.indexOf(n as (typeof DARTS_ORDER)[number]);
  const th = k * SEG_RAD;
  return { x: DARTS_CX + detSin(th) * radius, y: DARTS_CY - detCos(th) * radius };
}

type Phase = 'aim' | 'flight' | 'collect';
const FLIGHT_MS = 240;
const COLLECT_MS = 1100;

/** Points-attack darts: 3 darts per round, a swaying aim you can steady by holding. */
export class DartsProSim extends TickSimBase {
  phase: Phase = 'aim';
  round = 1;
  dartInRound = 0;
  /** Darts that have landed this round (drawn on the board). */
  darts: DartsHit[] = [];
  /** Target number of the round (x2 points), 0 when disabled. */
  targetNumber = 20;
  roundScore = 0;
  holdStartMs = -1;
  pending: DartsHit | null = null;
  flightMs = 0;
  collectMs = 0;
  trebles = 0;
  doubles = 0;
  bulls = 0;
  tons = 0;
  thrown = 0;
  private swayPhaseX = 0;
  private swayPhaseY = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: DartsProConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:darts-pro`);
    this.setupRound();
  }

  get totalRounds(): number {
    return this.cfg.rounds;
  }

  private setupRound(): void {
    this.swayPhaseX = Math.floor(this.rng() * 628) / 100;
    this.swayPhaseY = Math.floor(this.rng() * 628) / 100;
    const pool = [20, 19, 18, 17, 16, 15, 14, 13, 12, 11];
    this.targetNumber = this.cfg.targetNumberBonus ? pool[Math.floor(this.rng() * pool.length)]! : 0;
    this.dartInRound = 0;
    this.roundScore = 0;
    this.darts = [];
    this.phase = 'aim';
    this.holdStartMs = -1;
    this.emit('round', this.round, 0, this.targetNumber);
  }

  /** Sway amplitude in px for this round. */
  swayAmp(): number {
    return this.cfg.baseSway + (this.round - 1) * this.cfg.swayGrowth;
  }

  /** Steadiness factor from how long the throw has been held (breath control). */
  steadyFactor(atMs = this.elapsedMs): number {
    if (this.holdStartMs < 0) return 1;
    const h = (atMs - this.holdStartMs) / 1000;
    if (h < 0.6) return 1 - (0.62 * h) / 0.6;
    if (h < 1.6) return 0.38;
    if (h < 3) return 0.38 + ((h - 1.6) / 1.4) * 1.12;
    return 1.5;
  }

  /** Current sway offset added to the aim point when the dart is released. */
  sway(atMs = this.elapsedMs): { x: number; y: number } {
    const t = atMs / 1000;
    const a = this.swayAmp() * this.steadyFactor(atMs);
    return {
      x: a * detSin(this.swayPhaseX + t * 1.9) + a * 0.35 * detSin(this.swayPhaseY + t * 4.3),
      y: a * 0.8 * detSin(this.swayPhaseY + t * 2.6) + a * 0.3 * detCos(this.swayPhaseX + t * 3.7),
    };
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.phase !== 'aim') return;
    if (a === 2) {
      if (this.holdStartMs < 0) {
        this.holdStartMs = this.elapsedMs;
        this.emit('steady');
      }
      return;
    }
    if (a !== 1) return;
    const s = this.sway();
    const lx = Math.round((x + s.x) * 10) / 10;
    const ly = Math.round((y + s.y) * 10) / 10;
    const sc = dartsScoreAt(lx, ly);
    const bonus = this.targetNumber > 0 && sc.number === this.targetNumber;
    this.pending = { x: lx, y: ly, number: sc.number, ring: sc.ring, points: bonus ? sc.base * 2 : sc.base, bonus };
    this.phase = 'flight';
    this.flightMs = 0;
    this.holdStartMs = -1;
    this.thrown += 1;
    this.emit('throw', lx, ly);
  }

  protected override update(ms: number): void {
    if (this.phase === 'flight') {
      this.flightMs += ms;
      if (this.flightMs >= FLIGHT_MS) this.land();
    } else if (this.phase === 'collect') {
      this.collectMs += ms;
      if (this.collectMs >= COLLECT_MS) {
        if (this.round >= this.cfg.rounds) {
          this.emit('done', 0, 0, this.score);
          this.end();
          return;
        }
        this.round += 1;
        this.setupRound();
      }
    }
  }

  private land(): void {
    const h = this.pending!;
    this.pending = null;
    this.darts.push(h);
    this.score += h.points;
    this.roundScore += h.points;
    if (h.ring === 3) this.trebles += 1;
    if (h.ring === 2) this.doubles += 1;
    if (h.ring >= 25) this.bulls += 1;
    const tag = h.ring === 50 ? 'BULLSEYE' : h.ring === 25 ? 'BULL' : h.ring === 3 ? `T${h.number}` : h.ring === 2 ? `D${h.number}` : h.ring === 0 ? 'MISS' : `${h.number}`;
    this.emit('land', h.x, h.y, h.points, h.bonus ? `${tag} x2` : tag);
    this.dartInRound += 1;
    if (this.dartInRound >= 3) {
      let visitBonus = 0;
      if (this.roundScore >= 180) visitBonus = 60;
      else if (this.roundScore >= 140) visitBonus = 40;
      else if (this.roundScore >= 100) visitBonus = 20;
      if (visitBonus > 0) {
        this.tons += 1;
        this.score += visitBonus;
        this.emit('ton', DARTS_CX, DARTS_CY, visitBonus, this.roundScore >= 180 ? 'MAXIMUM!' : this.roundScore >= 140 ? 'TON-40!' : 'TON!');
      }
      this.phase = 'collect';
      this.collectMs = 0;
      this.emit('visit', 0, 0, this.roundScore + visitBonus);
    } else {
      this.phase = 'aim';
    }
  }

  summary(): Record<string, unknown> {
    return { rounds: this.round, darts: this.thrown, trebles: this.trebles, doubles: this.doubles, bulls: this.bulls, tons: this.tons };
  }
}

export const DARTS_PRO = defineTickGame<DartsProConfig, DartsProSim>({
  meta: {
    id: 'darts-pro',
    name: 'Darts Pro',
    category: 'sports',
    description:
      'Points-attack darts on a full regulation-style board. Steady your swaying aim, hunt trebles and bulls, and cash in on each round’s target number.',
    instructions:
      'Move the aim over the board (hover, drag or arrow keys). Press and hold to steady your hand — the sway shrinks for about a second, then grows again — and release to throw. Real scoring: doubles, trebles, 25 and 50 bull. Hits on the round’s target number count double and visits of 100+ earn a bonus. The sway grows every round.',
    controls: 'Hover/drag to aim, hold and release to throw. Keyboard: arrows aim, hold Space and release.',
    displayOrder: 61,
    engineVersion: '1.0.0',
    width: DARTS_W,
    height: DARTS_H,
    inputBounds: { aMax: 2, xMax: DARTS_W, yMax: DARTS_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [3451, 3670, 3881, 4196],
    params: {
      rounds: { kind: 'int', min: 4, max: 12, def: 8, label: 'Rounds (3 darts each)' },
      baseSway: { kind: 'int', min: 6, max: 40, def: 18, label: 'Base sway (px)' },
      swayGrowth: { kind: 'int', min: 0, max: 10, def: 4, label: 'Sway growth per round (px)' },
      targetNumberBonus: { kind: 'bool', def: true, label: 'Round target number scores double' },
    },
  },
  create: (seed, cfg) => new DartsProSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'aim') return null;
    if (sim.holdStartMs < 0) return rng() < 0.12 ? [2, DARTS_CX, DARTS_CY] : null;
    const held = sim.elapsedMs - sim.holdStartMs;
    if (held < 650 || (held < 1500 && rng() < 0.85)) return null;
    // Aim at the treble of the round target (or 20), with human hand error.
    const n = sim.targetNumber || 20;
    const p = dartsAimPoint(n, (DARTS_RINGS.trebleIn + DARTS_RINGS.trebleOut) / 2);
    const err = 40;
    const x = sportsClamp(Math.round(p.x + sportsNoise(rng) * err), 0, DARTS_W);
    const y = sportsClamp(Math.round(p.y + sportsNoise(rng) * err), 0, DARTS_H);
    return [1, x, y];
  },
});
