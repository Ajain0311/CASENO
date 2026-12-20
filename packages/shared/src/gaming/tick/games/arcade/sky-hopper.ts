import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface SkyHopperConfig extends TickConfigBase {
  gravity: number;
  flapVelocity: number;
  startSpeed: number;
  maxSpeed: number;
  speedPerPillar: number;
  startGap: number;
  minGap: number;
  gapShrinkPerPillar: number;
  pillarSpacing: number;
  coinChancePct: number;
}

export const SKY_HOPPER_W = 360;
export const SKY_HOPPER_H = 600;
export const SKY_HOPPER_GROUND = 548;
export const SKY_HOPPER_X = 104;
export const SKY_HOPPER_R = 13;
export const SKY_HOPPER_PILLAR_W = 62;
const COIN_R = 10;
const HOVER_MAX_MS = 2500;

export interface SkyHopperPillar {
  id: number;
  x: number;
  gapY: number;
  gap: number;
  passed: boolean;
  coin: { y: number; taken: boolean } | null;
}

/** Tap to flap a small creature through seeded pillar gaps that tighten as the speed climbs. */
export class SkyHopperSim extends TickSimBase {
  y = 280;
  vy = 0;
  started = false;
  private hoverMs = 0;
  dead = false;
  dist = 0;
  speed: number;
  pillars: SkyHopperPillar[] = [];
  passedCount = 0;
  coins = 0;
  flaps = 0;
  perfectStreak = 0;
  readonly meter = new ArcadeInputMeter();
  bestStreak = 0;
  private nextId = 1;
  private lastGapY = 280;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: SkyHopperConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:sky-hopper`);
    this.speed = cfg.startSpeed;
    this.spawnPillar(SKY_HOPPER_W + 120);
  }

  /** Gap size for the n-th pillar (0-based); the same for every player. */
  private gapFor(n: number): number {
    return Math.max(this.cfg.minGap, this.cfg.startGap - n * this.cfg.gapShrinkPerPillar);
  }

  private spawnPillar(x: number): void {
    const n = this.nextId - 1;
    const gap = this.gapFor(n);
    const lo = 70 + gap / 2;
    const hi = SKY_HOPPER_GROUND - 40 - gap / 2;
    const maxShift = 150 + Math.min(80, n * 3);
    const a = Math.max(lo, this.lastGapY - maxShift);
    const b = Math.min(hi, this.lastGapY + maxShift);
    const gapY = Math.round(a + this.rng() * (b - a));
    this.lastGapY = gapY;
    const coin = this.rng() * 100 < this.cfg.coinChancePct ? { y: Math.round(gapY + (this.rng() - 0.5) * gap * 0.5), taken: false } : null;
    this.pillars.push({ id: this.nextId++, x, gapY, gap, passed: false, coin });
  }

  input(a: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over || a !== 0) return;
    this.started = true;
    this.vy = -this.cfg.flapVelocity;
    this.flaps += 1;
    this.emit('flap', SKY_HOPPER_X, Math.round(this.y));
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (!this.started) {
      this.hoverMs += ms;
      if (this.hoverMs >= HOVER_MAX_MS) this.started = true;
    }
    if (this.started) {
      this.vy = Math.min(620, this.vy + this.cfg.gravity * dt);
      this.y += this.vy * dt;
      if (this.y < SKY_HOPPER_R) {
        this.y = SKY_HOPPER_R;
        this.vy = 0;
      }
    }
    const dx = this.speed * dt;
    this.dist += dx;
    for (const p of this.pillars) p.x -= dx;
    while (this.pillars.length && this.pillars[0]!.x < -SKY_HOPPER_PILLAR_W - 10) this.pillars.shift();
    const lastP = this.pillars[this.pillars.length - 1];
    if (!lastP || lastP.x < SKY_HOPPER_W + 40 - this.cfg.pillarSpacing) this.spawnPillar((lastP ? lastP.x : SKY_HOPPER_W) + this.cfg.pillarSpacing);

    // coins + scoring
    for (const p of this.pillars) {
      if (p.coin && !p.coin.taken) {
        const cx = p.x + SKY_HOPPER_PILLAR_W / 2;
        const ddx = cx - SKY_HOPPER_X;
        const ddy = p.coin.y - this.y;
        const rr = SKY_HOPPER_R + COIN_R;
        if (ddx * ddx + ddy * ddy <= rr * rr) {
          p.coin.taken = true;
          this.coins += 1;
          this.score += 15;
          this.emit('coin', Math.round(cx), p.coin.y, 15);
        }
      }
      if (!p.passed && p.x + SKY_HOPPER_PILLAR_W < SKY_HOPPER_X - SKY_HOPPER_R) {
        p.passed = true;
        this.passedCount += 1;
        let pts = 10;
        const perfect = Math.abs(this.y - p.gapY) <= p.gap * 0.18;
        if (perfect) {
          this.perfectStreak += 1;
          this.bestStreak = Math.max(this.bestStreak, this.perfectStreak);
          pts += 5 * Math.min(4, this.perfectStreak);
        } else this.perfectStreak = 0;
        this.score += pts;
        this.speed = Math.min(this.cfg.maxSpeed, this.speed + this.cfg.speedPerPillar);
        this.emit('pass', SKY_HOPPER_X, Math.round(this.y), pts, perfect ? 'perfect' : undefined);
        if (this.passedCount % 10 === 0) this.emit('level', 0, 0, this.passedCount / 10 + 1);
      }
    }

    // collisions
    if (this.y + SKY_HOPPER_R >= SKY_HOPPER_GROUND) {
      this.y = SKY_HOPPER_GROUND - SKY_HOPPER_R;
      this.crash();
      return;
    }
    for (const p of this.pillars) {
      if (p.x > SKY_HOPPER_X + SKY_HOPPER_R || p.x + SKY_HOPPER_PILLAR_W < SKY_HOPPER_X - SKY_HOPPER_R) continue;
      const top = p.gapY - p.gap / 2;
      const bot = p.gapY + p.gap / 2;
      if (this.hitsRect(p.x, -1000, SKY_HOPPER_PILLAR_W, top + 1000) || this.hitsRect(p.x, bot, SKY_HOPPER_PILLAR_W, 2000)) {
        this.crash();
        return;
      }
    }
  }

  private hitsRect(rx: number, ry: number, rw: number, rh: number): boolean {
    const nx = Math.max(rx, Math.min(SKY_HOPPER_X, rx + rw));
    const ny = Math.max(ry, Math.min(this.y, ry + rh));
    const dx = SKY_HOPPER_X - nx;
    const dy = this.y - ny;
    // a slightly forgiving hitbox (2px) keeps grazes fair
    const r = SKY_HOPPER_R - 2;
    return dx * dx + dy * dy < r * r;
  }

  private crash(): void {
    this.dead = true;
    this.emit('crash', SKY_HOPPER_X, Math.round(this.y));
    this.end();
  }

  /** Next pillar the creature still has to clear (bot/client helper). */
  nextPillar(): SkyHopperPillar | null {
    for (const p of this.pillars) if (p.x + SKY_HOPPER_PILLAR_W >= SKY_HOPPER_X - SKY_HOPPER_R) return p;
    return null;
  }

  summary(): Record<string, unknown> {
    return { pillars: this.passedCount, coins: this.coins, flaps: this.flaps, bestPerfectStreak: this.bestStreak };
  }
}

export const SKY_HOPPER = defineTickGame<SkyHopperConfig, SkyHopperSim>({
  meta: {
    id: 'sky-hopper',
    name: 'Sky Hopper',
    category: 'arcade',
    description:
      'Flap a round little sky critter through crystal pillars. The gaps tighten and the wind picks up with every pillar — thread the centre for streak bonuses and snag coins on the way.',
    instructions:
      'Tap, click or press Space to flap. Each pillar cleared is worth 10 points, plus up to +20 for a perfect streak through the middle of the gap. Coins inside the gaps are worth 15. Touching a pillar or the ground ends the run.',
    controls: 'Tap, click, Space, W or Up arrow to flap.',
    displayOrder: 11,
    engineVersion: '1.0.0',
    width: SKY_HOPPER_W,
    height: SKY_HOPPER_H,
    inputBounds: { aMax: 0, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [3140, 3220, 3316, 3465],
    params: {
      gravity: { kind: 'int', min: 900, max: 2200, def: 1500, label: 'Gravity (px/s²)' },
      flapVelocity: { kind: 'int', min: 300, max: 600, def: 440, label: 'Flap strength (px/s)' },
      startSpeed: { kind: 'int', min: 100, max: 220, def: 140, label: 'Starting speed (px/s)' },
      maxSpeed: { kind: 'int', min: 160, max: 360, def: 250, label: 'Top speed (px/s)' },
      speedPerPillar: { kind: 'num', min: 0, max: 6, def: 2.5, label: 'Speed gain per pillar' },
      startGap: { kind: 'int', min: 130, max: 240, def: 180, label: 'Starting gap (px)' },
      minGap: { kind: 'int', min: 100, max: 180, def: 124, label: 'Tightest gap (px)' },
      gapShrinkPerPillar: { kind: 'num', min: 0, max: 4, def: 1.5, label: 'Gap shrink per pillar (px)' },
      pillarSpacing: { kind: 'int', min: 170, max: 320, def: 220, label: 'Pillar spacing (px)' },
      coinChancePct: { kind: 'int', min: 0, max: 100, def: 55, label: 'Coin chance per gap (%)' },
    },
  },
  create: (seed, cfg) => new SkyHopperSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.over || !sim.meter.room(sim.elapsedMs)) return null;
    const p = sim.nextPillar();
    // keep the bob centred on the gap (or an untaken coin) with a casual, noisy hand
    let target = p ? p.gapY : 300;
    if (p?.coin && !p.coin.taken && rng() < 0.7) target = Math.max(p.gapY - p.gap * 0.15, Math.min(p.gapY + p.gap * 0.15, p.coin.y));
    target += 26 + (rng() - 0.5) * 40;
    if (sim.y > target && sim.vy > -60 && rng() < 0.75) return [0];
    if (!sim.started && rng() < 0.05) return [0];
    return null;
  },
});
