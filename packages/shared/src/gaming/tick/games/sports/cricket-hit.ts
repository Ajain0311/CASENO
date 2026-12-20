import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsNoise } from './physics.js';

export interface CricketHitConfig extends TickConfigBase {
  overs: number;
  wickets: number;
  startFlightMs: number;
  speedUpPerOverMs: number;
  perfectWindowMs: number;
}

export const CRICKET_W = 420;
export const CRICKET_H = 640;
/** Batting crease (where the ball is struck) and the bowler's release point. */
export const CRICKET_BAT_Y = 520;
export const CRICKET_RELEASE_Y = 150;
const RUNUP_MS = 1100;
const RESULT_MS = 1250;

export type CricketLength = 'yorker' | 'full' | 'good' | 'short';

export interface CricketDelivery {
  /** Lateral line at the batsman, -1 (left) .. 1 (right); |line| < 0.35 is on the stumps. */
  line: number;
  /** Sideways drift from release to the crease (swing), px. */
  drift: number;
  length: CricketLength;
  /** Progress 0..1 at which the ball pitches. */
  bounceAt: number;
  flightMs: number;
}

type Phase = 'runup' | 'flight' | 'result';

/** Timing-based batting: read the line, swing to the correct side at the right moment. */
export class CricketHitSim extends TickSimBase {
  phase: Phase = 'runup';
  phaseMs = 0;
  ball = 0;
  overNo = 0;
  runs = 0;
  wicketsLost = 0;
  delivery: CricketDelivery = { line: 0, drift: 0, length: 'good', bounceAt: 0.6, flightMs: 900 };
  swingAtMs = -1;
  swingSide = 0;
  lastRuns = -1;
  lastCall = '';
  /** Signed timing error of the last swing in ms (negative = early). */
  lastTiming = 0;
  fours = 0;
  sixes = 0;
  streak = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: CricketHitConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:cricket-hit`);
    this.newDelivery();
  }

  get totalBalls(): number {
    return this.cfg.overs * 6;
  }

  get maxWickets(): number {
    return this.cfg.wickets;
  }

  private newDelivery(): void {
    const r = this.rng;
    const roll = r();
    const length: CricketLength = roll < 0.15 ? 'yorker' : roll < 0.45 ? 'full' : roll < 0.8 ? 'good' : 'short';
    const bounceAt = length === 'yorker' ? 0.97 : length === 'full' ? 0.82 : length === 'good' ? 0.68 : 0.5;
    const line = Math.round((r() * 2 - 1) * 100) / 100;
    const drift = Math.round((r() * 2 - 1) * (10 + this.overNo * 4));
    const base = this.cfg.startFlightMs - this.overNo * this.cfg.speedUpPerOverMs;
    const flightMs = Math.max(420, Math.round(base + (r() * 2 - 1) * 70 + (length === 'short' ? 60 : 0)));
    this.delivery = { line, drift, length, bounceAt, flightMs };
    this.phase = 'runup';
    this.phaseMs = 0;
    this.swingAtMs = -1;
    this.swingSide = 0;
    this.emit('ready', this.ball, this.overNo);
  }

  /** 0..1 progress of the ball from the release to the crease. */
  progress(): number {
    return this.phase === 'flight' ? Math.min(1.2, this.phaseMs / this.delivery.flightMs) : this.phase === 'result' ? 1 : 0;
  }

  /** Correct side for the current line: 1 = left, 2 = right; 0 = either (straight). */
  correctSide(): number {
    const l = this.delivery.line;
    return l < -0.2 ? 1 : l > 0.2 ? 2 : 0;
  }

  private window(): number {
    const w = this.cfg.perfectWindowMs;
    return this.delivery.length === 'yorker' ? w * 0.8 : w;
  }

  input(a: number): void {
    if (this.over || (a !== 1 && a !== 2)) return;
    if (this.phase !== 'flight' || this.swingAtMs >= 0) return;
    this.swingAtMs = this.phaseMs;
    this.swingSide = a;
    const dt = this.swingAtMs - this.delivery.flightMs;
    this.emit('swing', a, 0, dt);
    if (dt < -3 * this.window()) {
      // far too early: a clean miss, the ball carries on
      return;
    }
    this.resolve(dt);
  }

  private resolve(dt: number): void {
    const w = this.window();
    const ad = dt < 0 ? -dt : dt;
    const side = this.correctSide();
    const right = side === 0 || side === this.swingSide;
    let runs = -1;
    let call = '';
    let wicket = false;
    if (ad <= w) {
      runs = right ? 6 : 4;
    } else if (ad <= 2 * w) {
      runs = right ? 4 : 1;
    } else if (ad <= 3 * w) {
      if (right) runs = 1;
      else {
        wicket = true;
        call = 'CAUGHT!';
      }
    } else {
      this.miss();
      return;
    }
    this.lastTiming = Math.round(dt);
    this.finish(wicket ? 0 : runs, wicket, call || (runs === 6 ? 'SIX!' : runs === 4 ? 'FOUR!' : `${runs} RUN${runs === 1 ? '' : 'S'}`));
  }

  private miss(): void {
    const onStumps = Math.abs(this.delivery.line) < 0.35;
    this.lastTiming = this.swingAtMs >= 0 ? Math.round(this.swingAtMs - this.delivery.flightMs) : 0;
    if (onStumps) this.finish(0, true, 'BOWLED!');
    else this.finish(0, false, this.swingAtMs >= 0 ? 'MISSED' : 'DOT BALL');
  }

  private finish(runs: number, wicket: boolean, call: string): void {
    this.phase = 'result';
    this.phaseMs = 0;
    this.lastRuns = runs;
    this.lastCall = call;
    if (wicket) {
      this.wicketsLost += 1;
      this.streak = 0;
      this.emit('wicket', 0, 0, this.wicketsLost, call);
      return;
    }
    let pts = runs * 10;
    if (runs >= 4) {
      this.streak += 1;
      if (runs === 4) this.fours += 1;
      else this.sixes += 1;
      if (this.streak >= 2) pts += 10 * Math.min(5, this.streak - 1);
    } else this.streak = 0;
    this.runs += runs;
    this.score += pts;
    this.emit('runs', this.swingSide, 0, runs, call);
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    if (this.phase === 'runup' && this.phaseMs >= RUNUP_MS) {
      this.phase = 'flight';
      this.phaseMs = 0;
      this.emit('bowl');
    } else if (this.phase === 'flight') {
      if (this.phaseMs >= this.delivery.flightMs + 3 * this.window() + 20) this.miss();
    } else if (this.phase === 'result' && this.phaseMs >= RESULT_MS) {
      this.ball += 1;
      if (this.ball % 6 === 0) {
        this.overNo += 1;
        if (this.ball < this.totalBalls) this.emit('overDone', this.overNo);
      }
      if (this.wicketsLost >= this.cfg.wickets || this.ball >= this.totalBalls) {
        this.end();
        return;
      }
      this.newDelivery();
    }
  }

  summary(): Record<string, unknown> {
    return { balls: this.ball, runs: this.runs, wickets: this.wicketsLost, fours: this.fours, sixes: this.sixes };
  }
}

/** Reference-bot scratch state (verification only), kept outside the simulation. */
const CRICKET_BOT_PLANS = new WeakMap<CricketHitSim, { ball: number; at: number; side: number }>();

export const CRICKET_HIT = defineTickGame<CricketHitConfig, CricketHitSim>({
  meta: {
    id: 'cricket-hit',
    name: 'Cricket Hit',
    category: 'sports',
    description:
      'Face over after over of seeded deliveries — full, short, yorkers, swinging in and out. Time your shot and pick the side to smash fours and sixes before you lose your wickets.',
    instructions:
      'Watch the bowler’s line. Tap the LEFT half of the screen (or ←) to play to the left, the RIGHT half (or →) to play to the right; straight balls can go either way. Perfect timing as the ball reaches the bat scores a six, good timing a four, and so on. Playing to the wrong side costs runs and a badly-timed wrong-side shot is caught. Miss a ball on the stumps and you are bowled. Consecutive boundaries earn a bonus.',
    controls: 'Tap left or right half (mouse or touch). Keyboard: ← / → (or A / D).',
    displayOrder: 66,
    engineVersion: '1.0.0',
    width: CRICKET_W,
    height: CRICKET_H,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1610, 1710, 1794, 2110],
    params: {
      overs: { kind: 'int', min: 2, max: 10, def: 5, label: 'Overs (6 balls each)' },
      wickets: { kind: 'int', min: 1, max: 5, def: 3, label: 'Wickets' },
      startFlightMs: { kind: 'int', min: 600, max: 1400, def: 950, label: 'First-over ball flight (ms)' },
      speedUpPerOverMs: { kind: 'int', min: 0, max: 120, def: 60, label: 'Speed-up per over (ms)' },
      perfectWindowMs: { kind: 'int', min: 15, max: 80, def: 32, label: 'Perfect timing window (ms)' },
    },
  },
  create: (seed, cfg) => new CricketHitSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'flight' || sim.swingAtMs >= 0) return null;
    // Commit to a swing time once per ball: arrival time plus human timing error.
    let plan = CRICKET_BOT_PLANS.get(sim);
    if (!plan || plan.ball !== sim.ball) {
      const cs = sim.correctSide();
      const side = cs === 0 ? (rng() < 0.5 ? 1 : 2) : rng() < 0.85 ? cs : 3 - cs;
      plan = { ball: sim.ball, at: sim.delivery.flightMs + sportsNoise(rng) * 160, side };
      CRICKET_BOT_PLANS.set(sim, plan);
    }
    return sim.phaseMs >= plan.at ? [plan.side] : null;
  },
});
