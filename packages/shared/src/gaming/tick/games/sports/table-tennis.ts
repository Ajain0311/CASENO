import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { sportsClamp, sportsNoise } from './physics.js';

export interface TableTennisConfig extends TickConfigBase {
  pointsPerGame: number;
  aiSpeed: number;
  aiReactionMs: number;
  aiErrorPct: number;
  startBallSpeed: number;
}

export const TT_W = 420;
export const TT_H = 640;
export const TT_TABLE = { left: 60, right: 360, top: 90, bottom: 570 } as const;
export const TT_NET_Y = 330;
export const TT_PADDLE_HALF = 34;
export const TT_BALL_R = 7;
/** Player paddle may move between these lines (behind its end of the table). */
export const TT_ME_Y = { min: 560, max: 625 } as const;
export const TT_AI_Y = 50;
const PLAYER_SPEED = 1300;
const SUB = 4;

type Phase = 'serve' | 'rally' | 'point';

/** Top-down table tennis: position and sweep your paddle to place returns past a limited AI. */
export class TableTennisSim extends TickSimBase {
  phase: Phase = 'serve';
  phaseMs = 0;
  ball = { x: 210, y: 600, vx: 0, vy: 0 };
  /** 0 = towards the AI, 1 = towards the player. */
  dir = 0;
  /** Where the ball will bounce on the receiver's half (for the shadow / bounce cue). */
  land = { x: 210, y: 200 };
  bounced = false;
  speed = 420;
  me = { x: 210, y: 600, vx: 0, tx: 210, ty: 600 };
  ai = { x: 210, tx: 210 };
  myPoints = 0;
  aiPoints = 0;
  gamesWon = 0;
  gamesLost = 0;
  rally = 0;
  returns = 0;
  bestRally = 0;
  serverIsMe = true;
  lastWinner = 0;
  private aiWait = 0;
  private aiOut = false;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: TableTennisConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:table-tennis`);
    this.serverIsMe = this.rng() < 0.5;
    this.prepareServe();
  }

  get pointsPerGame(): number {
    return this.cfg.pointsPerGame;
  }

  private prepareServe(): void {
    this.phase = 'serve';
    this.phaseMs = 0;
    this.rally = 0;
    this.speed = this.cfg.startBallSpeed;
    this.bounced = false;
    if (this.serverIsMe) this.ball = { x: this.me.x, y: TT_ME_Y.min - 10, vx: 0, vy: 0 };
    else this.ball = { x: this.ai.x, y: TT_AI_Y + 14, vx: 0, vy: 0 };
    this.emit('serveReady', this.serverIsMe ? 1 : 2);
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 1) return;
    this.me.tx = sportsClamp(x, 30, 390);
    this.me.ty = sportsClamp(y, TT_ME_Y.min, TT_ME_Y.max);
  }

  /** Launch the ball from (x,y) toward a landing spot, continuing past the far end. */
  private launch(fromX: number, fromY: number, landX: number, landY: number, towardMe: boolean): void {
    const dx = landX - fromX;
    const dy = landY - fromY;
    const d = Math.sqrt(dx * dx + dy * dy);
    this.ball = { x: fromX, y: fromY, vx: (dx / d) * this.speed, vy: (dy / d) * this.speed };
    this.dir = towardMe ? 1 : 0;
    this.land = { x: landX, y: landY };
    this.bounced = false;
    this.phase = 'rally';
    this.phaseMs = 0;
    if (!towardMe) {
      this.aiWait = this.cfg.aiReactionMs;
      this.aiOut = landX < TT_TABLE.left || landX > TT_TABLE.right;
    }
  }

  private aiShot(): void {
    // seeded placement, with a seeded chance of an unforced error that grows with the rally speed
    const err = this.cfg.aiErrorPct / 100 + Math.max(0, this.speed - 600) / 4000;
    let lx = 90 + Math.floor(this.rng() * 240);
    if (this.rng() < err) lx = this.rng() < 0.5 ? TT_TABLE.left - 18 : TT_TABLE.right + 18;
    const ly = 430 + Math.floor(this.rng() * 110);
    this.launch(this.ball.x, TT_AI_Y + 6, lx, ly, true);
    this.emit('aiHit', this.ball.x, TT_AI_Y);
  }

  protected override update(ms: number): void {
    this.phaseMs += ms;
    const dt = ms / 1000 / SUB;
    for (let s = 0; s < SUB; s += 1) {
      // player paddle (speed-limited follow)
      const dx = this.me.tx - this.me.x;
      const dy = this.me.ty - this.me.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const step = PLAYER_SPEED * dt;
      const ox = this.me.x;
      if (d <= step) {
        this.me.x = this.me.tx;
        this.me.y = this.me.ty;
      } else {
        this.me.x += (dx / d) * step;
        this.me.y += (dy / d) * step;
      }
      this.me.vx = (this.me.x - ox) / dt;
      // AI paddle
      if (this.phase === 'rally' && this.dir === 0) {
        if (this.aiWait > 0) this.aiWait -= ms / SUB;
        else {
          const t = (TT_AI_Y - this.ball.y) / (this.ball.vy || -1);
          this.ai.tx = this.aiOut ? 210 : sportsClamp(this.ball.x + this.ball.vx * t, 30, 390);
        }
      } else if (this.phase !== 'serve' || this.serverIsMe) this.ai.tx = 210 + (this.ball.x - 210) * 0.3;
      const ad = this.ai.tx - this.ai.x;
      const astep = this.cfg.aiSpeed * dt;
      this.ai.x += ad > astep ? astep : ad < -astep ? -astep : ad;
      if (this.phase === 'rally') this.moveBall(dt);
      if (this.phase !== 'rally') break;
    }
    if (this.phase === 'serve') {
      if (this.serverIsMe) this.ball.x = this.me.x;
      if (this.phaseMs >= 700) {
        if (this.serverIsMe) {
          const lx = 120 + Math.floor(this.rng() * 180);
          this.launch(this.me.x, TT_ME_Y.min - 10, lx, 160 + Math.floor(this.rng() * 60), false);
          this.emit('hit', this.me.x, TT_ME_Y.min);
        } else this.aiShot();
      }
    } else if (this.phase === 'point' && this.phaseMs >= 800) this.afterPoint();
  }

  private moveBall(dt: number): void {
    const b = this.ball;
    const py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!this.bounced && ((this.dir === 1 && b.y >= this.land.y) || (this.dir === 0 && b.y <= this.land.y))) {
      this.bounced = true;
      const out = this.land.x < TT_TABLE.left || this.land.x > TT_TABLE.right;
      if (out) {
        this.emit('out', this.land.x, this.land.y);
        this.pointTo(this.dir === 1 ? 1 : 2);
        return;
      }
      this.emit('bounce', this.land.x, this.land.y);
    }
    if (this.dir === 1) {
      const line = this.me.y;
      if (py < line && b.y >= line) {
        const off = b.x - this.me.x;
        if (off >= -TT_PADDLE_HALF - TT_BALL_R && off <= TT_PADDLE_HALF + TT_BALL_R) {
          this.playerHit(off);
          return;
        }
      }
      if (b.y > TT_H + 20) this.pointTo(2);
    } else {
      if (py > TT_AI_Y && b.y <= TT_AI_Y) {
        const off = b.x - this.ai.x;
        if (off >= -TT_PADDLE_HALF - TT_BALL_R && off <= TT_PADDLE_HALF + TT_BALL_R) {
          this.rally += 1;
          this.speed = Math.min(950, this.speed + 22);
          this.aiShot();
          return;
        }
      }
      if (b.y < -20) this.pointTo(1);
    }
  }

  private playerHit(off: number): void {
    this.rally += 1;
    this.returns += 1;
    if (this.rally > this.bestRally) this.bestRally = this.rally;
    // Forward contact (closer to the table) hits harder; edge contact angles the return.
    const forward = (TT_ME_Y.max - this.me.y) / (TT_ME_Y.max - TT_ME_Y.min);
    this.speed = Math.min(980, this.speed + 14 + forward * 60);
    const norm = off / (TT_PADDLE_HALF + TT_BALL_R);
    const sweep = sportsClamp(this.me.vx * 0.06, -60, 60);
    const lx = Math.round(210 + norm * 165 + sweep);
    const ly = Math.round(130 + (1 - forward) * 90);
    this.score += 2;
    this.launch(this.ball.x, this.me.y - 2, lx, ly, false);
    this.emit('hit', this.ball.x, this.me.y, Math.round(forward * 100), forward > 0.7 ? 'SMASH' : '');
  }

  private pointTo(who: number): void {
    this.phase = 'point';
    this.phaseMs = 0;
    this.lastWinner = who;
    if (who === 1) {
      this.myPoints += 1;
      this.score += 20 + Math.min(30, this.rally * 2);
    } else this.aiPoints += 1;
    this.emit('point', who, 0, this.rally);
  }

  private afterPoint(): void {
    const n = this.cfg.pointsPerGame;
    const a = this.myPoints;
    const b = this.aiPoints;
    const done = (a >= n || b >= n) && (Math.abs(a - b) >= 2 || a >= n + 4 || b >= n + 4);
    if (done) {
      if (a > b) {
        this.gamesWon += 1;
        this.score += 150;
        this.emit('gameWon', a, b);
      } else {
        this.gamesLost += 1;
        this.emit('gameLost', a, b);
      }
      this.myPoints = 0;
      this.aiPoints = 0;
      this.serverIsMe = (this.gamesWon + this.gamesLost) % 2 === 0;
    } else if ((a + b) % 2 === 0) this.serverIsMe = !this.serverIsMe;
    this.prepareServe();
  }

  summary(): Record<string, unknown> {
    return { gamesWon: this.gamesWon, gamesLost: this.gamesLost, returns: this.returns, bestRally: this.bestRally };
  }
}

/** Reference-bot scratch state (verification only). */
const TT_BOT = new WeakMap<TableTennisSim, { at: number; x: number; y: number; plan: number; off: number }>();

export const TABLE_TENNIS = defineTickGame<TableTennisConfig, TableTennisSim>({
  meta: {
    id: 'table-tennis',
    name: 'Table Tennis',
    category: 'sports',
    description:
      'Fast top-down table tennis against a quick but human-limited AI. Use the edge of your paddle to angle returns, step in to smash and win games to 11.',
    instructions:
      'Drag your paddle behind your end of the table. Where the ball meets the paddle sets the angle (centre goes straight, edges go wide), sweeping sideways adds more angle and stepping toward the table hits harder. Returns that miss the table lose the point. Points won score 20 plus a rally bonus, every return 2, and each game won 150. Serves alternate every two points and are automatic.',
    controls: 'Drag the paddle (mouse or touch). Keyboard: arrows / WASD move the paddle.',
    displayOrder: 68,
    engineVersion: '1.0.0',
    width: TT_W,
    height: TT_H,
    inputBounds: { aMax: 1, xMax: TT_W, yMax: TT_H },
    // Continuous paddle steering: the client logs a new target at most every 80 ms and only on
    // an 8 px change (≤ 13 per second); sessions are capped at 180 s to bound the payload.
    maxInputsPerSecond: 15,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [404, 480, 505, 676],
    params: {
      pointsPerGame: { kind: 'int', min: 5, max: 21, def: 11, label: 'Points per game' },
      aiSpeed: { kind: 'int', min: 200, max: 900, def: 250, label: 'AI paddle top speed (px/s)' },
      aiReactionMs: { kind: 'int', min: 60, max: 500, def: 220, label: 'AI reaction time (ms)' },
      aiErrorPct: { kind: 'int', min: 0, max: 30, def: 8, label: 'AI unforced error chance (%)' },
      startBallSpeed: { kind: 'int', min: 250, max: 700, def: 480, label: 'Rally start speed (px/s)' },
    },
  },
  create: (seed, cfg) => new TableTennisSim(seed, cfg),
  bot: (sim, rng) => {
    let st = TT_BOT.get(sim);
    if (!st) {
      st = { at: -1000, x: 210, y: 600, plan: -1, off: 0 };
      TT_BOT.set(sim, st);
    }
    if (sim.elapsedMs - st.at < 120) return null;
    let tx = 210;
    let ty = 600;
    if (sim.phase === 'rally' && sim.dir === 1) {
      if (st.plan !== sim.rally) {
        st.plan = sim.rally;
        st.off = sportsNoise(rng) * 48;
      }
      const t = (ty - sim.ball.y) / (sim.ball.vy || 1);
      tx = sim.ball.x + sim.ball.vx * t - st.off;
      ty = 590 + rng() * 20;
    }
    if (Math.abs(tx - st.x) + Math.abs(ty - st.y) < 8) return null;
    st.at = sim.elapsedMs;
    st.x = tx;
    st.y = ty;
    return [1, sportsClamp(Math.round(tx), 0, TT_W), sportsClamp(Math.round(ty), 0, TT_H)];
  },
});
