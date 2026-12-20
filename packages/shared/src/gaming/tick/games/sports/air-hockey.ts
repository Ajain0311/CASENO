import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsBounceOffPoint, sportsClamp, sportsNoise, type SportsBody } from './physics.js';

export interface AirHockeyConfig extends TickConfigBase {
  goalsToWin: number;
  aiSpeed: number;
  aiSpeedPerGoal: number;
  aiThinkMs: number;
  puckMaxSpeed: number;
}

export const HOCKEY_W = 420;
export const HOCKEY_H = 640;
export const HOCKEY_T = { left: 22, right: 398, top: 44, bottom: 616 } as const;
export const HOCKEY_MID = 330;
export const HOCKEY_GOAL_HALF = 66;
export const HOCKEY_PUCK_R = 16;
export const HOCKEY_MALLET_R = 26;
const PLAYER_SPEED = 1500;
const SUB = 4;

export interface HockeyMallet extends SportsBody {
  tx: number;
  ty: number;
}

type Phase = 'play' | 'goal';

/** Air hockey against a deterministic, speed-limited AI with a reaction interval. */
export class AirHockeySim extends TickSimBase {
  phase: Phase = 'play';
  phaseMs = 0;
  puck: SportsBody = { x: 210, y: 330, vx: 0, vy: 0, r: HOCKEY_PUCK_R };
  me: HockeyMallet = { x: 210, y: 560, vx: 0, vy: 0, r: HOCKEY_MALLET_R, tx: 210, ty: 560 };
  ai: HockeyMallet = { x: 210, y: 100, vx: 0, vy: 0, r: HOCKEY_MALLET_R, tx: 210, ty: 100 };
  myGoals = 0;
  aiGoals = 0;
  hits = 0;
  lastScorer = 0;
  private aiThink = 0;
  private stuckMs = 0;
  private aiAimX = 210;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: AirHockeyConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:air-hockey`);
    this.serve(this.rng() < 0.5 ? 1 : 2);
  }

  get goalsToWin(): number {
    return this.cfg.goalsToWin;
  }

  aiMaxSpeed(): number {
    return this.cfg.aiSpeed + this.cfg.aiSpeedPerGoal * this.myGoals;
  }

  /** Puts the puck on the side of `who` (1 = player, 2 = AI) with a gentle seeded nudge. */
  private serve(who: number): void {
    const dx = Math.round((this.rng() * 2 - 1) * 60);
    this.puck = { x: 210 + dx, y: who === 1 ? 430 : 230, vx: 0, vy: 0, r: HOCKEY_PUCK_R };
    this.me.x = 210;
    this.me.y = 560;
    this.me.tx = 210;
    this.me.ty = 560;
    this.ai.x = 210;
    this.ai.y = 100;
    this.ai.tx = 210;
    this.ai.ty = 100;
    this.phase = 'play';
    this.phaseMs = 0;
    this.emit('serve', who);
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 1) return;
    this.me.tx = sportsClamp(x, HOCKEY_T.left + HOCKEY_MALLET_R, HOCKEY_T.right - HOCKEY_MALLET_R);
    this.me.ty = sportsClamp(y, HOCKEY_MID + HOCKEY_MALLET_R, HOCKEY_T.bottom - HOCKEY_MALLET_R);
  }

  private steer(m: HockeyMallet, maxSpeed: number, dt: number, top: boolean): void {
    const dx = m.tx - m.x;
    const dy = m.ty - m.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const step = maxSpeed * dt;
    const ox = m.x;
    const oy = m.y;
    if (d <= step) {
      m.x = m.tx;
      m.y = m.ty;
    } else {
      m.x += (dx / d) * step;
      m.y += (dy / d) * step;
    }
    m.x = sportsClamp(m.x, HOCKEY_T.left + m.r, HOCKEY_T.right - m.r);
    m.y = top ? sportsClamp(m.y, HOCKEY_T.top + m.r, HOCKEY_MID - m.r) : sportsClamp(m.y, HOCKEY_MID + m.r, HOCKEY_T.bottom - m.r);
    m.vx = (m.x - ox) / dt;
    m.vy = (m.y - oy) / dt;
  }

  private thinkAi(): void {
    const p = this.puck;
    const a = this.ai;
    if (p.y < HOCKEY_MID + 10) {
      if (p.vy < -260 && p.y > a.y) {
        // defend: get between the puck and the goal
        a.tx = sportsClamp(210 + (p.x - 210) * 0.55, 150, 270);
        a.ty = HOCKEY_T.top + 50;
        return;
      }
      if (p.y < HOCKEY_T.top + 44) {
        // puck along the back rail: give it room instead of pinning it
        a.tx = p.x < 210 ? p.x + 80 : p.x - 80;
        a.ty = HOCKEY_T.top + 110;
        return;
      }
      if (a.y < p.y - 8) {
        // strike through the puck toward a seeded spot in the player's goal
        if (this.rng() < 0.35) this.aiAimX = 210 + Math.round((this.rng() * 2 - 1) * 70);
        const gx = this.aiAimX - p.x;
        const gy = HOCKEY_T.bottom + 40 - p.y;
        const gl = Math.sqrt(gx * gx + gy * gy);
        a.tx = p.x + (gx / gl) * 40;
        a.ty = p.y + (gy / gl) * 40;
      } else {
        // get back behind the puck
        a.tx = p.x + (p.x < 210 ? 30 : -30);
        a.ty = p.y - 50;
      }
    } else {
      a.tx = 210 + (p.x - 210) * 0.4;
      a.ty = HOCKEY_T.top + 70;
    }
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    if (this.phase === 'goal') {
      if (this.phaseMs >= 1000) {
        if (this.myGoals >= this.cfg.goalsToWin || this.aiGoals >= this.cfg.goalsToWin) {
          this.end();
          return;
        }
        this.serve(this.lastScorer === 1 ? 2 : 1);
      }
      return;
    }
    this.aiThink += ms;
    if (this.aiThink >= this.cfg.aiThinkMs) {
      this.aiThink = 0;
      this.thinkAi();
    }
    const dt = ms / 1000 / SUB;
    const p = this.puck;
    // Referee rule: a puck trapped against a back rail for 1.5 s is re-served in that half.
    const nearBack = p.y < HOCKEY_T.top + 40 || p.y > HOCKEY_T.bottom - 40;
    const slow = p.vx * p.vx + p.vy * p.vy < 250 * 250;
    this.stuckMs = nearBack && (slow || p.x < HOCKEY_T.left + 30 || p.x > HOCKEY_T.right - 30) ? this.stuckMs + ms : 0;
    if (this.stuckMs >= 1500) {
      this.stuckMs = 0;
      const top = p.y < HOCKEY_MID;
      this.puck = { x: 210, y: top ? 230 : 430, vx: 0, vy: 0, r: HOCKEY_PUCK_R };
      this.emit('reset', 210, top ? 230 : 430);
      return;
    }
    for (let s = 0; s < SUB; s += 1) {
      this.steer(this.me, PLAYER_SPEED, dt, false);
      this.steer(this.ai, this.aiMaxSpeed(), dt, true);
      const fr = 1 - 0.3 * dt;
      p.vx *= fr;
      p.vy *= fr;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.walls();
      for (const [m, who] of [[this.me, 1], [this.ai, 2]] as const) {
        const hit = this.malletHit(m);
        if (hit > 0) {
          if (who === 1 && hit > 40) this.hits += 1;
          if (hit > 120) this.emit('hit', p.x, p.y, Math.round(hit));
          this.walls();
          this.unpin(m);
        }
      }
      const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (sp > this.cfg.puckMaxSpeed) {
        p.vx = (p.vx / sp) * this.cfg.puckMaxSpeed;
        p.vy = (p.vy / sp) * this.cfg.puckMaxSpeed;
      }
      if (p.y < HOCKEY_T.top - p.r) {
        this.goal(1);
        return;
      }
      if (p.y > HOCKEY_T.bottom + p.r) {
        this.goal(2);
        return;
      }
    }
  }

  private walls(): void {
    const p = this.puck;
    const t = HOCKEY_T;
    let hit = 0;
    if (p.x < t.left + p.r) {
      p.x = t.left + p.r;
      if (p.vx < 0) {
          hit = -p.vx;
          p.vx = -p.vx * 0.9;
        }
    } else if (p.x > t.right - p.r) {
      p.x = t.right - p.r;
      if (p.vx > 0) {
          hit = p.vx;
          p.vx = -p.vx * 0.9;
        }
    }
    const inMouth = p.x > 210 - HOCKEY_GOAL_HALF && p.x < 210 + HOCKEY_GOAL_HALF;
    if (!inMouth) {
      if (p.y < t.top + p.r && p.y > t.top - p.r) {
        p.y = t.top + p.r;
        if (p.vy < 0) {
          hit = -p.vy;
          p.vy = -p.vy * 0.9;
        }
      } else if (p.y > t.bottom - p.r && p.y < t.bottom + p.r) {
        p.y = t.bottom - p.r;
        if (p.vy > 0) {
          hit = p.vy;
          p.vy = -p.vy * 0.9;
        }
      }
    }
    for (const gy of [t.top, t.bottom]) {
      hit = Math.max(hit, sportsBounceOffPoint(p, 210 - HOCKEY_GOAL_HALF, gy, 3, 0.85));
      hit = Math.max(hit, sportsBounceOffPoint(p, 210 + HOCKEY_GOAL_HALF, gy, 3, 0.85));
    }
    if (hit > 150) this.emit('wall', p.x, p.y, Math.round(hit));
  }

  /** If the puck is wedged against the rail, the mallet gives way instead of pushing it through. */
  private unpin(m: HockeyMallet): void {
    const p = this.puck;
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const min = p.r + m.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 0;
    const ny = d > 1e-6 ? dy / d : 1;
    m.x = p.x + nx * min;
    m.y = p.y + ny * min;
  }

  /** Puck vs a kinematic mallet (mallet treated as infinitely heavy). */
  private malletHit(m: HockeyMallet): number {
    const p = this.puck;
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const min = p.r + m.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return 0;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 0;
    const ny = d > 1e-6 ? dy / d : 1;
    p.x = m.x + nx * min;
    p.y = m.y + ny * min;
    const rvx = p.vx - m.vx;
    const rvy = p.vy - m.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0;
    p.vx = m.vx + rvx - 1.9 * vn * nx;
    p.vy = m.vy + rvy - 1.9 * vn * ny;
    return -vn;
  }

  private goal(who: number): void {
    this.lastScorer = who;
    this.phase = 'goal';
    this.phaseMs = 0;
    if (who === 1) {
      this.myGoals += 1;
      // Harder shots are worth more: +1 point per 25 px/s of puck speed.
      const sp = Math.sqrt(this.puck.vx * this.puck.vx + this.puck.vy * this.puck.vy);
      let pts = 100 + Math.floor(sp / 25);
      if (this.myGoals >= this.cfg.goalsToWin) {
        pts += 300 + Math.floor(this.remainingMs() / 1000) * 2;
        this.emit('win');
      }
      this.score += pts;
      this.emit('goal', this.puck.x, HOCKEY_T.top, pts);
    } else {
      this.aiGoals += 1;
      this.emit('conceded', this.puck.x, HOCKEY_T.bottom);
      if (this.aiGoals >= this.cfg.goalsToWin) this.emit('lost');
    }
  }

  summary(): Record<string, unknown> {
    return { goals: this.myGoals, conceded: this.aiGoals, hits: this.hits };
  }
}

/** Reference-bot scratch state (verification only), kept outside the simulation. */
const HOCKEY_BOT = new WeakMap<AirHockeySim, { at: number; x: number; y: number; aim: number }>();

export const AIR_HOCKEY = defineTickGame<AirHockeyConfig, AirHockeySim>({
  meta: {
    id: 'air-hockey',
    name: 'Air Hockey',
    category: 'sports',
    description:
      'Fast table hockey against a sharp but fair AI opponent. Bank shots off the rails, defend your slot and be the first to reach the goal target.',
    instructions:
      'Drag your mallet around your half of the table — it follows your finger or mouse. Hit the puck into the slot at the top. The AI mallet has a top speed and needs a moment to react, and it gets quicker as you score. Each goal is 100 points plus a bonus for shot speed; winning the match adds 300 plus a bonus for time left.',
    controls: 'Drag the mallet (mouse or touch). Keyboard: arrows / WASD move the mallet.',
    displayOrder: 67,
    engineVersion: '1.0.0',
    width: HOCKEY_W,
    height: HOCKEY_H,
    inputBounds: { aMax: 1, xMax: HOCKEY_W, yMax: HOCKEY_H },
    // Continuous mallet steering: the client sends a new target at most every 80 ms and only
    // after an 8 px change (≤ 13 per second). Session length is capped at 180 s so even a
    // constant drag stays well under the 4000-input / 92 KB payload limits.
    maxInputsPerSecond: 15,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [586, 732, 895, 1171],
    params: {
      goalsToWin: { kind: 'int', min: 3, max: 11, def: 7, label: 'Goals to win' },
      aiSpeed: { kind: 'int', min: 300, max: 1000, def: 520, label: 'AI mallet top speed (px/s)' },
      aiSpeedPerGoal: { kind: 'int', min: 0, max: 80, def: 30, label: 'AI speed-up per goal you score' },
      aiThinkMs: { kind: 'int', min: 60, max: 300, def: 120, label: 'AI reaction interval (ms)' },
      puckMaxSpeed: { kind: 'int', min: 700, max: 2000, def: 1300, label: 'Puck top speed (px/s)' },
    },
  },
  create: (seed, cfg) => new AirHockeySim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'play') return null;
    let st = HOCKEY_BOT.get(sim);
    if (!st) {
      st = { at: -1000, x: 210, y: 560, aim: 210 };
      HOCKEY_BOT.set(sim, st);
    }
    if (sim.elapsedMs - st.at < 140) return null;
    const p = sim.puck;
    let tx: number;
    let ty: number;
    if (p.y > HOCKEY_MID - 10) {
      if (p.y > HOCKEY_T.bottom - 44) {
        tx = p.x < 210 ? p.x + 80 : p.x - 80;
        ty = HOCKEY_T.bottom - 110;
      } else if (sim.me.y > p.y + 8) {
        if (rng() < 0.3) st.aim = 210 + (rng() * 2 - 1) * 60;
        const gx = st.aim - p.x;
        const gy = HOCKEY_T.top - 40 - p.y;
        const gl = Math.sqrt(gx * gx + gy * gy);
        tx = p.x + (gx / gl) * 40;
        ty = p.y + (gy / gl) * 40;
      } else {
        tx = p.x + (p.x < 210 ? 34 : -34);
        ty = p.y + 55;
      }
    } else {
      tx = 210 + (p.x - 210) * 0.4;
      ty = HOCKEY_T.bottom - 70;
    }
    tx += sportsNoise(rng) * 30;
    ty += sportsNoise(rng) * 30;
    if (Math.abs(tx - st.x) + Math.abs(ty - st.y) < 8) return null;
    st.at = sim.elapsedMs;
    st.x = tx;
    st.y = ty;
    return [1, sportsClamp(Math.round(tx), 0, HOCKEY_W), sportsClamp(Math.round(ty), 0, HOCKEY_H)];
  },
});
