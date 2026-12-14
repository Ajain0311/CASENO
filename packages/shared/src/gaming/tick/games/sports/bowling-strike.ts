import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsBounceOffSegment, sportsClamp, sportsCollideCircles, sportsNoise, type SportsBody } from './physics.js';

export interface BowlingStrikeConfig extends TickConfigBase {
  ballSpeed: number;
  hookStrength: number;
  rackJitter: number;
}

export const BOWL_W = 420;
export const BOWL_H = 640;
export const BOWL_LANE_L = 130;
export const BOWL_LANE_R = 290;
export const BOWL_LANE_TOP = 58;
export const BOWL_START_Y = 590;
export const BOWL_HEAD_Y = 190;
export const BOWL_BALL_R = 16;
export const BOWL_PIN_R = 9;
export const BOWL_POS_MIN = 146;
export const BOWL_POS_MAX = 274;
/** Spin is logged as `y = BOWL_SPIN_MID + spin * 100` (spin in -1..1). */
export const BOWL_SPIN_MID = 100;

/** Standard pin spots, head pin first (pins 1..10). */
export const BOWL_PIN_SPOTS: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i <= row; i += 1) out.push({ x: 210 + (i - row / 2) * 46, y: BOWL_HEAD_Y - row * 40 });
  }
  return out;
})();

export interface BowlingPin extends SportsBody {
  spotX: number;
  spotY: number;
  standing: boolean;
  /** Knocked during the current roll. */
  down: boolean;
  gone: boolean;
}

type Phase = 'position' | 'rolling' | 'settle' | 'done';

/** Score sheet: frame totals given the rolls so far (unknown bonuses counted as 0). */
export function bowlingFrames(rolls: number[]): { marks: string[]; total: number | null }[] {
  const frames: { marks: string[]; total: number | null }[] = [];
  let i = 0;
  let run = 0;
  for (let f = 0; f < 10; f += 1) {
    const a = rolls[i];
    if (a === undefined) {
      frames.push({ marks: [], total: null });
      continue;
    }
    const mk = (v: number | undefined, prev?: number) =>
      v === undefined ? '' : v === 10 && prev === undefined ? 'X' : prev !== undefined && prev + v === 10 && prev < 10 ? '/' : v === 0 ? '-' : String(v);
    if (f === 9) {
      const b = rolls[i + 1];
      const c = rolls[i + 2];
      const marks = [mk(a)];
      if (b !== undefined) marks.push(a === 10 ? (b === 10 ? 'X' : mk(b)) : mk(b, a));
      if (c !== undefined) {
        const twoOpen = a === 10 && b !== undefined && b < 10;
        marks.push(twoOpen ? mk(c, b) : c === 10 ? 'X' : mk(c));
      }
      const need = a === 10 || (b !== undefined && a + b === 10) ? 3 : 2;
      const have = [a, b, c].slice(0, need).filter((v) => v !== undefined) as number[];
      run += have.reduce((s, v) => s + v, 0);
      frames.push({ marks, total: have.length === need ? run : null });
      i += need;
      continue;
    }
    if (a === 10) {
      const b1 = rolls[i + 1];
      const b2 = rolls[i + 2];
      run += 10 + (b1 ?? 0) + (b2 ?? 0);
      frames.push({ marks: ['', 'X'], total: b2 !== undefined ? run : null });
      i += 1;
      continue;
    }
    const b = rolls[i + 1];
    if (b === undefined) {
      run += a;
      frames.push({ marks: [mk(a)], total: null });
      i += 1;
      continue;
    }
    if (a + b === 10) {
      const n = rolls[i + 2];
      run += 10 + (n ?? 0);
      frames.push({ marks: [mk(a), '/'], total: n !== undefined ? run : null });
    } else {
      run += a + b;
      frames.push({ marks: [mk(a), mk(b, a)], total: run });
    }
    i += 2;
  }
  return frames;
}

/** Running score counting only rolls that have happened (bonuses still to come count 0). */
export function bowlingRunningScore(rolls: number[]): number {
  let total = 0;
  let i = 0;
  for (let f = 0; f < 10; f += 1) {
    const a = rolls[i];
    if (a === undefined) break;
    if (f === 9) {
      total += rolls.slice(i, i + 3).reduce((s, v) => s + v, 0);
      break;
    }
    if (a === 10) {
      total += 10 + (rolls[i + 1] ?? 0) + (rolls[i + 2] ?? 0);
      i += 1;
    } else {
      const b = rolls[i + 1];
      total += a + (b ?? 0) + (b !== undefined && a + b === 10 ? (rolls[i + 2] ?? 0) : 0);
      i += 2;
    }
  }
  return total;
}

/** Ten-pin bowling: position, aim and spin the ball; circle-collision pin action; real 10-frame scoring. */
export class BowlingStrikeSim extends TickSimBase {
  phase: Phase = 'position';
  frame = 0;
  rollInFrame = 0;
  rolls: number[] = [];
  pins: BowlingPin[] = [];
  ball: SportsBody & { gutter: boolean; spin: number } = { x: 210, y: BOWL_START_Y, vx: 0, vy: 0, r: BOWL_BALL_R, gutter: false, spin: 0 };
  /** y below which the lane is dry and the ball hooks (seeded per game, drawn on the lane). */
  oilLine = 330;
  rollMs = 0;
  settleMs = 0;
  lastKnocked = 0;
  strikes = 0;
  spares = 0;
  gutters = 0;
  private jitter: { x: number; y: number }[] = [];
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: BowlingStrikeConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bowling-strike`);
    this.oilLine = 300 + Math.floor(this.rng() * 70);
    this.rack(true);
  }

  /** Sets the full rack (with the pinsetter's small seeded jitter) or keeps the standing pins. */
  private rack(full: boolean): void {
    if (full) {
      const j = this.cfg.rackJitter;
      this.jitter = BOWL_PIN_SPOTS.map(() => ({ x: Math.round((this.rng() * 2 - 1) * j * 10) / 10, y: Math.round((this.rng() * 2 - 1) * j * 10) / 10 }));
      this.pins = BOWL_PIN_SPOTS.map((s, i) => {
        const x = s.x + this.jitter[i]!.x;
        const y = s.y + this.jitter[i]!.y;
        return { x, y, vx: 0, vy: 0, r: BOWL_PIN_R, spotX: x, spotY: y, standing: true, down: false, gone: false };
      });
    } else {
      for (const p of this.pins) {
        if (!p.standing) {
          p.gone = true;
          continue;
        }
        p.x = p.spotX;
        p.y = p.spotY;
        p.vx = 0;
        p.vy = 0;
        p.down = false;
      }
    }
    this.ball = { x: 210, y: BOWL_START_Y, vx: 0, vy: 0, r: BOWL_BALL_R, gutter: false, spin: 0 };
    this.phase = 'position';
  }

  standingCount(): number {
    let n = 0;
    for (const p of this.pins) if (p.standing && !p.gone) n += 1;
    return n;
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.phase !== 'position') return;
    if (a === 1) {
      this.ball.x = sportsClamp(x, BOWL_POS_MIN, BOWL_POS_MAX);
      return;
    }
    if (a !== 2) return;
    const dx = x - this.ball.x;
    const dy = BOWL_HEAD_Y - BOWL_START_Y;
    const d = Math.sqrt(dx * dx + dy * dy);
    this.ball.vx = (dx / d) * this.cfg.ballSpeed;
    this.ball.vy = (dy / d) * this.cfg.ballSpeed;
    this.ball.spin = sportsClamp((y - BOWL_SPIN_MID) / 100, -1, 1);
    this.phase = 'rolling';
    this.rollMs = 0;
    this.emit('roll', this.ball.x, this.ball.y);
  }

  protected override update(ms: number): void {
    if (this.phase === 'rolling') {
      this.rollMs += ms;
      const sub = 4;
      for (let s = 0; s < sub; s += 1) this.physics(ms / 1000 / sub);
      let moving = false;
      for (const p of this.pins) if (!p.gone && (p.vx * p.vx + p.vy * p.vy > 36)) moving = true;
      const ballDone = this.ball.y < -40;
      if ((ballDone && !moving) || this.rollMs > 5000) this.finishRoll();
    } else if (this.phase === 'settle') {
      this.settleMs += ms;
      if (this.settleMs >= 1100) this.advance();
    }
  }

  private physics(dt: number): void {
    const b = this.ball;
    if (b.y > -40) {
      if (!b.gutter && b.y < this.oilLine && b.y > BOWL_LANE_TOP) b.vx += b.spin * this.cfg.hookStrength * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (!b.gutter && b.y > BOWL_HEAD_Y - 10 && (b.x < BOWL_LANE_L || b.x > BOWL_LANE_R)) {
        b.gutter = true;
        b.x = b.x < 210 ? BOWL_LANE_L - 12 : BOWL_LANE_R + 12;
        b.vx = 0;
        this.emit('gutter', b.x, b.y);
      }
      if (!b.gutter && b.y < BOWL_LANE_TOP - 10 && (b.x < BOWL_LANE_L || b.x > BOWL_LANE_R)) b.gutter = true;
    }
    const decay = 1 - 1.6 * dt;
    for (const p of this.pins) {
      if (p.gone) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= decay;
      p.vy *= decay;
      if (p.vx * p.vx + p.vy * p.vy < 4) {
        p.vx = 0;
        p.vy = 0;
      }
      // kickback plates beside the pin deck
      sportsBounceOffSegment(p, BOWL_LANE_L - 22, 0, BOWL_LANE_L - 22, 230, 2, 0.55);
      sportsBounceOffSegment(p, BOWL_LANE_R + 22, 0, BOWL_LANE_R + 22, 230, 2, 0.55);
      if (p.y < BOWL_LANE_TOP - 14 || p.y > 260) {
        p.gone = true;
        this.knock(p);
      }
      if (!b.gutter && b.y > -40) {
        const hit = sportsCollideCircles(b, p, 7, 1.5, 0.7);
        if (hit > 0) {
          this.knock(p);
          if (hit > 120) this.emit('pin', p.x, p.y, Math.round(hit));
        }
      }
    }
    for (let i = 0; i < this.pins.length; i += 1) {
      const p = this.pins[i]!;
      if (p.gone) continue;
      for (let j = i + 1; j < this.pins.length; j += 1) {
        const q = this.pins[j]!;
        if (q.gone) continue;
        const hit = sportsCollideCircles(p, q, 1.5, 1.5, 0.75);
        if (hit > 25) {
          if (p.down || hit > 60) this.knock(q);
          if (q.down || hit > 60) this.knock(p);
          if (hit > 90) this.emit('pin', q.x, q.y, Math.round(hit));
        }
      }
    }
  }

  private knock(p: BowlingPin): void {
    if (p.down) return;
    p.down = true;
  }

  private finishRoll(): void {
    let knocked = 0;
    for (const p of this.pins) {
      if (!p.standing) continue;
      const dx = p.x - p.spotX;
      const dy = p.y - p.spotY;
      if (p.down || p.gone || dx * dx + dy * dy > 9) {
        p.standing = false;
        knocked += 1;
      }
    }
    if (this.ball.gutter && knocked === 0) this.gutters += 1;
    this.lastKnocked = knocked;
    this.rolls.push(knocked);
    const before = this.score;
    this.score = bowlingRunningScore(this.rolls);
    const left = this.standingCount();
    let call = knocked === 0 ? (this.ball.gutter ? 'GUTTER' : 'MISS') : `${knocked}`;
    const firstBall = this.isFirstBallOfRack();
    if (left === 0 && firstBall) {
      call = 'STRIKE!';
      this.strikes += 1;
    } else if (left === 0) {
      call = 'SPARE!';
      this.spares += 1;
    }
    this.emit('result', 210, 140, this.score - before, call);
    this.phase = 'settle';
    this.settleMs = 0;
  }

  /** True when the roll just taken was thrown at a full rack. */
  private isFirstBallOfRack(): boolean {
    if (this.frame < 9) return this.rollInFrame === 0;
    const r = this.rolls.slice(this.tenthStart());
    if (r.length === 1) return true;
    if (r.length === 2) return r[0] === 10;
    return (r[0] === 10 && r[1] === 10) || (r[0]! < 10 && r[0]! + r[1]! === 10);
  }

  private tenthStart(): number {
    let i = 0;
    for (let f = 0; f < 9; f += 1) i += this.rolls[i] === 10 ? 1 : 2;
    return i;
  }

  private advance(): void {
    if (this.frame < 9) {
      const left = this.standingCount();
      if (this.rollInFrame === 0 && left > 0) {
        this.rollInFrame = 1;
        this.rack(false);
        return;
      }
      this.frame += 1;
      this.rollInFrame = 0;
      this.emit('frame', this.frame + 1);
      this.rack(true);
      return;
    }
    const r = this.rolls.slice(this.tenthStart());
    const done = r.length === 3 || (r.length === 2 && r[0]! + r[1]! < 10);
    if (done) {
      this.phase = 'done';
      if (this.score === 300) this.emit('perfect');
      this.end();
      return;
    }
    this.rollInFrame = r.length;
    if (this.standingCount() === 0) this.rack(true);
    else this.rack(false);
  }

  summary(): Record<string, unknown> {
    return { frame: this.frame + 1, rolls: this.rolls.length, strikes: this.strikes, spares: this.spares, gutters: this.gutters };
  }
}

export const BOWLING_STRIKE = defineTickGame<BowlingStrikeConfig, BowlingStrikeSim>({
  meta: {
    id: 'bowling-strike',
    name: 'Bowling Strike',
    category: 'sports',
    description:
      'Ten frames of ten-pin bowling with real pin action. Line up your start, pick your angle and spin, and chase strikes and spares with genuine frame scoring.',
    instructions:
      'Drag the ball left or right on the approach to set your start, choose a spin with the buttons, then swipe up toward the pins to roll. Spin only grips once the ball leaves the oil (the lighter part of the lane), so it hooks late. Strikes add your next two balls, spares your next one — up to 300 in ten frames.',
    controls: 'Drag to position, tap spin, swipe up to roll. Keyboard: A/D position, ←/→ aim, Q/E spin, Space rolls.',
    displayOrder: 64,
    engineVersion: '1.0.0',
    width: BOWL_W,
    height: BOWL_H,
    inputBounds: { aMax: 2, xMax: BOWL_W, yMax: 200 },
    session: { def: 210, min: 120, max: 360 },
    targetScoreByFee: [145, 155, 163, 178],
    params: {
      ballSpeed: { kind: 'int', min: 380, max: 800, def: 560, label: 'Ball speed (px/s)' },
      hookStrength: { kind: 'int', min: 0, max: 900, def: 520, label: 'Hook strength on the dry back end' },
      rackJitter: { kind: 'num', min: 0, max: 3, def: 1.5, label: 'Pinsetter jitter (px)' },
    },
  },
  create: (seed, cfg) => new BowlingStrikeSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'position' || rng() < 0.96) return null;
    // Roll from just right of centre at the pocket; spares aim at the middle of what is left.
    const start = 222;
    if (Math.abs(sim.ball.x - start) > 0.5) return [1, start];
    let tx = 221;
    const standing = sim.pins.filter((p) => p.standing && !p.gone);
    if (standing.length > 0 && standing.length < 10) tx = standing.reduce((sum, p) => sum + p.spotX, 0) / standing.length;
    const aim = tx + sportsNoise(rng) * 14;
    return [2, sportsClamp(Math.round(aim), 0, BOWL_W), BOWL_SPIN_MID + Math.round(sportsNoise(rng) * 10)];
  },
});
