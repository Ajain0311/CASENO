import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TOAD_W = 960;
export const TOAD_H = 560;
const GRAVITY = 820;

export interface LilyPlatform {
  id: number;
  x: number;
  y: number;
  width: number;
  kind: 'lily' | 'mushroom';
}

export interface PondFly {
  id: number;
  x: number;
  y: number;
  lantern: boolean;
  taken: boolean;
}

export class JadeToadJumpSim extends TickSimBase {
  private readonly rng: () => number;
  platforms: LilyPlatform[] = [];
  flies: PondFly[] = [];
  nextId = 1;

  toadX = 180;
  toadY = 390;
  toadVx = 0;
  toadVy = 0;
  grounded = true;
  standingPlatId = 1;
  tongueMs = 0;
  tongueX = 0;
  tongueY = 0;
  scrollOffset = 0;

  lives = 3;
  maxLives = 3;
  invulnMs = 0;
  fliesCaught = 0;
  leapsMade = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:jade-toad-jump:slingshot`);
    this.platforms.push({ id: this.nextId++, x: 180, y: 425, width: 130, kind: 'lily' });
    this.toadX = 180;
    this.toadY = 400;
    this.spawnUntil(TOAD_W + 420);
  }

  private spawnUntil(targetRight: number): void {
    while (this.platforms.length === 0 || this.platforms[this.platforms.length - 1]!.x < targetRight) {
      const prev = this.platforms[this.platforms.length - 1]!;
      const gap = 145 + this.rng() * 125;
      const nx = prev.x + gap;
      const ny = 290 + this.rng() * 165;
      const isMush = this.rng() < 0.28;
      this.platforms.push({
        id: this.nextId++,
        x: nx,
        y: ny,
        width: isMush ? 88 : 112 - Math.min(28, this.leapsMade),
        kind: isMush ? 'mushroom' : 'lily',
      });
      // Place floating dragonfly or lantern ring above gap!
      if (this.rng() < 0.85) {
        this.flies.push({
          id: this.nextId++,
          x: prev.x + gap * 0.52,
          y: Math.min(ny, prev.y) - 105 - this.rng() * 65,
          lantern: this.rng() < 0.35,
          taken: false,
        });
      }
    }
  }

  /**
   * a: 0=slingshotLaunch(x:0..300 vx-encoded, y:0..300 vy-encoded), 1=whipTongue(x:0..960, y:0..560)
   */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0 && this.grounded) {
      const vx = 140 + (Math.max(0, Math.min(300, x)) / 300) * 440;
      const vy = -(260 + (Math.max(0, Math.min(300, y)) / 300) * 460);
      this.grounded = false;
      this.toadVx = vx;
      this.toadVy = vy;
      this.leapsMade += 1;
      this.emit('good', Math.round(this.toadX), Math.round(this.toadY), 15, 'BOING!');
    } else if (a === 1 && !this.grounded && this.tongueMs <= 0) {
      this.tongueMs = 240;
      this.tongueX = x;
      this.tongueY = y;
      // Check snag within 115px of target OR within 130px along tongue ray
      let snapped = false;
      for (const f of this.flies) {
        if (f.taken) continue;
        if (Math.hypot(f.x - x, f.y - y) < 88 || Math.hypot(f.x - this.toadX, f.y - this.toadY) < 165) {
          f.taken = true;
          snapped = true;
          this.fliesCaught += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (f.lantern ? 120 : 85) * this.streak;
          this.score += pts;
          if (f.lantern) {
            // Grapple swing boost forward & up!
            this.toadVy = -390;
            this.toadVx = Math.max(this.toadVx, 320);
          } else {
            this.toadVy = Math.min(this.toadVy, -210);
          }
          this.emit('score', Math.round(f.x), Math.round(f.y), pts, f.lantern ? `SWING! +${pts}` : `SNACK +${pts}`);
          break;
        }
      }
      if (!snapped) {
        this.emit('hit', Math.round(x), Math.round(y), 0, 'ZIP');
      }
    }
  }

  private splashRespawn(): void {
    this.lives -= 1;
    this.streak = 1;
    if (this.lives <= 0) {
      this.emit('bad', Math.round(this.toadX), TOAD_H - 60, 0, 'KOI CHOMP!');
      this.end();
      return;
    }
    const safe = this.platforms.find((p) => p.x >= 120 && p.x <= TOAD_W - 140) ?? this.platforms[0];
    if (safe) {
      this.toadX = safe.x;
      this.toadY = safe.y - 24;
    } else {
      this.toadX = 180;
      this.toadY = 360;
    }
    this.toadVx = 0;
    this.toadVy = 0;
    this.grounded = true;
    this.emit('bad', Math.round(this.toadX), Math.round(this.toadY), 0, 'SPLASH! -1 LIFE');
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.tongueMs > 0) this.tongueMs = Math.max(0, this.tongueMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    // Gentle pond current drift moves everything slowly left even while perched
    const baseDrift = 28 + Math.min(48, this.elapsedMs / 1000);
    let camScroll = baseDrift * dt;

    if (!this.grounded) {
      const prevY = this.toadY;
      this.toadVy += GRAVITY * dt;
      this.toadX += this.toadVx * dt;
      this.toadY += this.toadVy * dt;

      if (this.toadX > TOAD_W * 0.36) {
        const extra = this.toadX - TOAD_W * 0.36;
        this.toadX = TOAD_W * 0.36;
        camScroll += extra;
      }

      // Check landing on platforms when falling
      if (this.toadVy > 0) {
        for (const p of this.platforms) {
          if (Math.abs(this.toadX - p.x) <= p.width * 0.56 && prevY <= p.y - 16 && this.toadY >= p.y - 22) {
            if (p.kind === 'mushroom') {
              this.toadY = p.y - 24;
              this.toadVy = -540;
              this.toadVx = Math.max(240, this.toadVx * 0.9);
              this.score += 60 * this.streak;
              this.emit('power', Math.round(p.x), Math.round(p.y), 60, 'MUSHROOM BOUNCE!');
            } else {
              this.toadY = p.y - 24;
              this.toadVx = 0;
              this.toadVy = 0;
              this.grounded = true;
              this.standingPlatId = p.id;
              this.streak = Math.min(6, this.streak + 1);
              this.bestStreak = Math.max(this.bestStreak, this.streak);
              const pts = 45 * this.streak;
              this.score += pts;
              this.emit('good', Math.round(p.x), Math.round(p.y), pts, `+${pts}`);
            }
            break;
          }
        }
      }

      // Direct air pickup of dragonflies if flying right through them
      for (const f of this.flies) {
        if (!f.taken && Math.hypot(f.x - this.toadX, f.y - this.toadY) < 36) {
          f.taken = true;
          this.fliesCaught += 1;
          const pts = 70 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(f.x), Math.round(f.y), pts, `MIDAIR +${pts}`);
        }
      }

      if (this.toadY > TOAD_H + 20) {
        this.splashRespawn();
      }
    } else {
      this.toadX -= camScroll;
      if (this.toadX < 25) {
        this.splashRespawn();
      }
    }

    this.scrollOffset += camScroll;
    for (const p of this.platforms) p.x -= camScroll;
    for (const f of this.flies) f.x -= camScroll;

    this.platforms = this.platforms.filter((p) => p.x > -140);
    this.flies = this.flies.filter((f) => !f.taken && f.x > -80);
    this.spawnUntil(TOAD_W + 420);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (!this.grounded) {
      const f = this.flies.find((fl) => !fl.taken && Math.hypot(fl.x - this.toadX, fl.y - this.toadY) < 160);
      if (f && this.tongueMs <= 0) return [1, Math.round(f.x), Math.round(f.y)];
      return null;
    }
    const next = this.platforms.find((p) => p.x > this.toadX + 55);
    if (!next) return [0, 150, 180];
    const dx = next.x - this.toadX;
    const dy = next.y - this.toadY;
    // Solve crisp parabolic launch time ~0.75s
    const tFlight = 0.72;
    const desiredVx = dx / tFlight;
    const desiredVy = (dy - 0.5 * GRAVITY * tFlight * tFlight) / tFlight;
    const qx = Math.max(0, Math.min(300, Math.round(((desiredVx - 140) / 440) * 300 + (rng() - 0.5) * 28)));
    const qy = Math.max(0, Math.min(300, Math.round(((-desiredVy - 260) / 460) * 300 + (rng() - 0.5) * 24)));
    return [0, qx, qy];
  }

  summary(): Record<string, unknown> {
    return {
      leapsMade: this.leapsMade,
      fliesCaught: this.fliesCaught,
      livesLeft: this.lives,
      bestStreak: this.bestStreak,
    };
  }
}

export const JADE_TOAD_JUMP = defineTickGame<TickConfigBase, JadeToadJumpSim>({
  meta: {
    id: 'jade-toad-jump',
    name: 'Jade Toad Jump',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Slingshot pond acrobatics: pull back to fling Jade Toad across floating lotus rafts & spring mushrooms while whipping a grapple tongue mid-air.',
    instructions: 'Pull back from Jade Toad (or hold & release ahead) to launch across floating Lily Rafts. Click/tap mid-air to whip Toad’s tongue at Dragonflies & swing Lanterns!',
    controls: 'Drag back & release (or click ahead) to leap; tap/Space mid-air for Grapple Tongue.',
    displayOrder: 124,
    width: TOAD_W,
    height: TOAD_H,
    inputBounds: { aMax: 1, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 10,
    scorePercent: 79,
    targetScoreByFee: [87109, 90364, 93950, 98474],
    params: {},
  },
  create: (seed, cfg) => new JadeToadJumpSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 250 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
