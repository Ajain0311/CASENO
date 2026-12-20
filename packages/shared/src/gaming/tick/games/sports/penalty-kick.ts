import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsClamp, sportsNoise } from './physics.js';

export interface PenaltyKickConfig extends TickConfigBase {
  kicksEach: number;
  keeperSpeed: number;
  keeperReactionMs: number;
  playerKeeperSpeed: number;
  aiShotMinMs: number;
}

export const PEN_W = 420;
export const PEN_H = 640;
/** Goal mouth in the goal plane (logical px). */
export const PEN_GOAL = { left: 60, right: 360, top: 120, bottom: 280 } as const;
export const PEN_SPOT = { x: 210, y: 560 } as const;
export const PEN_BALL_R_GOAL = 11;
export const PEN_REACH = 34;
const KEEPER_HOME = { x: 210, y: 236 };
const POWER_PERIOD = 1400;

type Mode = 'shoot' | 'save';
type Phase = 'ready' | 'charging' | 'runup' | 'flight' | 'result';

/** Alternating penalties: shoot against a seeded, human-limited keeper, then dive to save. */
export class PenaltyKickSim extends TickSimBase {
  mode: Mode = 'shoot';
  phase: Phase = 'ready';
  kick = 0;
  phaseMs = 0;
  chargeStartMs = -1;
  /** Ball flight from the spot to (tx, ty) in the goal plane. */
  tx = 210;
  ty = 200;
  flightMs = 700;
  power = 0;
  keeper = { x: KEEPER_HOME.x, y: KEEPER_HOME.y };
  /** AI keeper's pre-committed guess for the current shot (seeded per kick). */
  guess = { x: 210, y: 236 };
  private keeperGoal = { x: 210, y: 236 };
  private retargeted = false;
  /** Player keeper's desired position (from inputs). */
  want = { x: KEEPER_HOME.x, y: KEEPER_HOME.y };
  lastOutcome: 'goal' | 'save' | 'miss' | 'post' | '' = '';
  goals = 0;
  saves = 0;
  shotsTaken = 0;
  shotsFaced = 0;
  streak = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: PenaltyKickConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:penalty-kick`);
    this.setupKick();
  }

  get totalKicks(): number {
    return this.cfg.kicksEach * 2;
  }

  /** 0..1 difficulty ramp over the match. */
  private ramp(): number {
    return Math.min(1, this.kick / Math.max(1, this.totalKicks - 1));
  }

  private setupKick(): void {
    this.mode = this.kick % 2 === 0 ? 'shoot' : 'save';
    this.phase = this.mode === 'shoot' ? 'ready' : 'runup';
    this.phaseMs = 0;
    this.chargeStartMs = -1;
    this.keeper = { x: KEEPER_HOME.x, y: KEEPER_HOME.y };
    this.want = { x: KEEPER_HOME.x, y: KEEPER_HOME.y };
    this.retargeted = false;
    this.lastOutcome = '';
    if (this.mode === 'shoot') {
      const roll = this.rng();
      const side = roll < 0.35 ? 0 : roll < 0.7 ? 2 : 1;
      const high = this.rng() < 0.45;
      this.guess = { x: side === 0 ? 110 : side === 2 ? 310 : 210, y: side === 1 ? 236 : high ? 170 : 245 };
      this.keeperGoal = { ...this.guess };
    } else {
      const r = this.ramp();
      const wide = 0.45 + 0.4 * r;
      const sx = this.rng() < 0.5 ? -1 : 1;
      const off = Math.floor((0.15 + this.rng() * wide) * 150);
      this.tx = 210 + sx * Math.min(140, off);
      this.ty = 150 + Math.floor(this.rng() * 120);
      const slow = 260 - Math.floor(r * 140);
      this.flightMs = this.cfg.aiShotMinMs + Math.floor(this.rng() * slow);
      this.power = 0;
    }
    this.emit('kickSetup', this.kick, 0, this.mode === 'shoot' ? 1 : 2);
  }

  /** Oscillating power meter (0..1) while charging. */
  powerAt(atMs = this.elapsedMs): number {
    if (this.chargeStartMs < 0) return 0;
    const ph = ((atMs - this.chargeStartMs) % POWER_PERIOD) / POWER_PERIOD;
    return ph < 0.5 ? ph * 2 : 2 - ph * 2;
  }

  /** Small deterministic aim wobble that grows with power. */
  wobble(p: number, atMs = this.elapsedMs): { x: number; y: number } {
    const k = p * p * 14;
    return { x: k * detSin(atMs / 130), y: k * 0.6 * detSin(atMs / 170 + 1.3) };
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (this.mode === 'shoot') {
      if (a === 2 && this.phase === 'ready') {
        this.phase = 'charging';
        this.chargeStartMs = this.elapsedMs;
        this.emit('charge');
      } else if (a === 1 && this.phase === 'charging') {
        this.shoot(x, y);
      }
      return;
    }
    if (a === 3 && (this.phase === 'runup' || this.phase === 'flight')) {
      this.want = { x: sportsClamp(x, PEN_GOAL.left - 10, PEN_GOAL.right + 10), y: sportsClamp(y, PEN_GOAL.top + 20, PEN_GOAL.bottom - 20) };
    }
  }

  private shoot(x: number, y: number): void {
    const p = this.powerAt();
    const w = this.wobble(p);
    let ty = y + w.y;
    if (p > 0.86) ty -= (p - 0.86) * 420;
    this.tx = Math.round((x + w.x) * 10) / 10;
    this.ty = Math.round(ty * 10) / 10;
    this.power = Math.round(p * 100) / 100;
    this.flightMs = Math.round(950 - 560 * p);
    this.phase = 'flight';
    this.phaseMs = 0;
    this.shotsTaken += 1;
    this.emit('kick', PEN_SPOT.x, PEN_SPOT.y, Math.round(p * 100));
  }

  private moveToward(goal: { x: number; y: number }, speed: number, ms: number): void {
    const dx = goal.x - this.keeper.x;
    const dy = goal.y - this.keeper.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const step = (speed * ms) / 1000;
    if (d <= step || d < 1e-6) {
      this.keeper.x = goal.x;
      this.keeper.y = goal.y;
    } else {
      this.keeper.x += (dx / d) * step;
      this.keeper.y += (dy / d) * step;
    }
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    if (this.mode === 'shoot') {
      if (this.phase === 'flight') {
        const r = this.ramp();
        const central = this.guess.x === 210;
        const reaction = this.cfg.keeperReactionMs - r * 80 + (central ? 120 : 0);
        const speed = this.cfg.keeperSpeed + r * 120;
        if (!this.retargeted && this.phaseMs >= reaction) {
          this.retargeted = true;
          const ballSide = this.tx < 160 ? 0 : this.tx > 260 ? 2 : 1;
          const guessSide = this.guess.x < 160 ? 0 : this.guess.x > 260 ? 2 : 1;
          // A keeper who guessed the right way (or stayed central) can adjust; a wrong guess is committed.
          if (guessSide === ballSide || guessSide === 1) this.keeperGoal = { x: this.tx, y: this.ty };
        }
        // A keeper who stayed central only starts moving once he has read the shot.
        const spd = central ? (this.retargeted ? speed * 0.55 : 0) : speed;
        this.moveToward(this.keeperGoal, spd, ms);
        if (this.phaseMs >= this.flightMs) this.resolveShot();
      } else if (this.phase === 'result' && this.phaseMs >= 1100) this.nextKick();
      return;
    }
    // save mode
    if (this.phase === 'runup' || this.phase === 'flight') {
      this.moveToward(this.want, this.cfg.playerKeeperSpeed, ms);
    }
    if (this.phase === 'runup' && this.phaseMs >= 1000) {
      this.phase = 'flight';
      this.phaseMs = 0;
      this.shotsFaced += 1;
      this.emit('kick', PEN_SPOT.x, PEN_SPOT.y, 0);
    } else if (this.phase === 'flight' && this.phaseMs >= this.flightMs) {
      this.resolveSave();
    } else if (this.phase === 'result' && this.phaseMs >= 1100) this.nextKick();
  }

  private inGoal(): 'in' | 'post' | 'out' {
    const r = PEN_BALL_R_GOAL;
    const g = PEN_GOAL;
    const nearPost = Math.abs(this.tx - g.left) < r || Math.abs(this.tx - g.right) < r;
    const nearBar = Math.abs(this.ty - g.top) < r && this.tx > g.left - r && this.tx < g.right + r;
    if ((nearPost && this.ty > g.top - r && this.ty < g.bottom) || nearBar) return 'post';
    if (this.tx < g.left || this.tx > g.right || this.ty < g.top || this.ty > g.bottom) return 'out';
    return 'in';
  }

  private keeperReaches(): boolean {
    const dx = this.keeper.x - this.tx;
    const dy = this.keeper.y - this.ty;
    return dx * dx + dy * dy <= PEN_REACH * PEN_REACH;
  }

  private resolveShot(): void {
    const where = this.inGoal();
    this.phase = 'result';
    this.phaseMs = 0;
    if (where !== 'in') {
      this.lastOutcome = where === 'post' ? 'post' : 'miss';
      this.streak = 0;
      this.emit(where === 'post' ? 'post' : 'wide', this.tx, this.ty);
      return;
    }
    if (this.keeperReaches()) {
      this.lastOutcome = 'save';
      this.streak = 0;
      this.emit('saved', this.tx, this.ty);
      return;
    }
    this.lastOutcome = 'goal';
    this.goals += 1;
    this.streak += 1;
    const corner = Math.abs(this.tx - 210) > 105 && this.ty < 185;
    let pts = 100 + (corner ? 60 : 0);
    if (this.streak >= 3) pts += 30;
    this.score += pts;
    this.emit('goal', this.tx, this.ty, pts, corner ? 'TOP CORNER!' : 'GOAL!');
  }

  private resolveSave(): void {
    const where = this.inGoal();
    this.phase = 'result';
    this.phaseMs = 0;
    if (where !== 'in') {
      this.lastOutcome = where === 'post' ? 'post' : 'miss';
      this.score += 40;
      this.emit(where === 'post' ? 'post' : 'wide', this.tx, this.ty, 40);
      return;
    }
    if (this.keeperReaches()) {
      this.lastOutcome = 'save';
      this.saves += 1;
      this.streak += 1;
      const dx = this.keeper.x - this.tx;
      const dy = this.keeper.y - this.ty;
      const clean = dx * dx + dy * dy < 18 * 18;
      let pts = 100 + (clean ? 40 : 0);
      if (this.streak >= 3) pts += 30;
      this.score += pts;
      this.emit('saved', this.tx, this.ty, pts, clean ? 'CAUGHT IT!' : 'SAVED!');
      return;
    }
    this.lastOutcome = 'goal';
    this.streak = 0;
    this.emit('conceded', this.tx, this.ty);
  }

  private nextKick(): void {
    this.kick += 1;
    if (this.kick >= this.totalKicks) {
      this.end();
      return;
    }
    this.setupKick();
  }

  /** Normalised 0..1 flight progress for drawing. */
  flightProgress(): number {
    return this.phase === 'flight' ? Math.min(1, this.phaseMs / this.flightMs) : this.phase === 'result' ? 1 : 0;
  }

  summary(): Record<string, unknown> {
    return { kicks: this.kick, goals: this.goals, shots: this.shotsTaken, saves: this.saves, faced: this.shotsFaced };
  }
}

export const PENALTY_KICK = defineTickGame<PenaltyKickConfig, PenaltyKickSim>({
  meta: {
    id: 'penalty-kick',
    name: 'Penalty Kick',
    category: 'sports',
    description:
      'A penalty shoot-out where you take every kick and then go in goal. Pick your corner, time your power and outguess a keeper who has to commit early.',
    instructions:
      'Shooting: press and hold to start the power meter, move the reticle to your spot in the goal and release. More power means a faster shot, but past the red line the ball rises and the aim wobbles. The keeper guesses a side before you kick and needs time to react. Saving: drag the keeper toward the ball — he moves at a limited speed. Goals and saves score 100, top corners and clean catches pay extra.',
    controls: 'Hold, aim and release to shoot; drag the keeper to save. Keyboard: arrows aim/move, Space shoots.',
    displayOrder: 63,
    engineVersion: '1.0.0',
    width: PEN_W,
    height: PEN_H,
    inputBounds: { aMax: 3, xMax: PEN_W, yMax: PEN_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [4020, 4810, 4876, 5010],
    params: {
      kicksEach: { kind: 'int', min: 3, max: 10, def: 6, label: 'Kicks each (shots and saves)' },
      keeperSpeed: { kind: 'int', min: 250, max: 700, def: 360, label: 'AI keeper dive speed (px/s)' },
      keeperReactionMs: { kind: 'int', min: 120, max: 500, def: 300, label: 'AI keeper reaction (ms)' },
      playerKeeperSpeed: { kind: 'int', min: 300, max: 900, def: 440, label: 'Your keeper speed (px/s)' },
      aiShotMinMs: { kind: 'int', min: 380, max: 800, def: 460, label: 'Fastest AI shot flight (ms)' },
    },
  },
  create: (seed, cfg) => new PenaltyKickSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.mode === 'shoot') {
      if (sim.phase === 'ready') return sim.phaseMs > 700 && rng() < 0.1 ? [2] : null;
      if (sim.phase !== 'charging') return null;
      const p = sim.powerAt();
      if (p < 0.55 || p > 0.85 || rng() < 0.75) return null;
      const side = rng() < 0.5 ? -1 : 1;
      const x = 210 + side * (85 + rng() * 45) + sportsNoise(rng) * 30;
      const y = 150 + rng() * 100 + sportsNoise(rng) * 30;
      return [1, sportsClamp(Math.round(x), 0, PEN_W), sportsClamp(Math.round(y), 0, PEN_H)];
    }
    // Keeper: react after ~0.25s of ball flight, steering at a human-plausible rate (every 100 ms).
    if (sim.phase !== 'flight' || sim.phaseMs < 260 + rng() * 160 || sim.phaseMs % 100 !== 0) return null;
    const x = sim.tx + sportsNoise(rng) * 40;
    const y = sim.ty + sportsNoise(rng) * 40;
    return [3, sportsClamp(Math.round(x), 0, PEN_W), sportsClamp(Math.round(y), 0, PEN_H)];
  },
});
