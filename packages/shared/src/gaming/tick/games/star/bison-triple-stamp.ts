import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BTS_W = 960;
export const BTS_H = 560;

export class BisonTripleStampSim extends TickSimBase {
  private readonly rng: () => number;
  crates: Array<{ id: number; x: number; y: number; hp: number; gold: boolean }> = [];
  kegs: Array<{ id: number; x: number; y: number; vy: number; alive: boolean }> = [];
  lassos: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  nextId = 1;

  cartX = BTS_W / 2;
  dirX = 0;
  fireCdMs = 0;
  salvoCdMs = 0;
  invulnMs = 0;
  stars = 3;
  spawnCdMs = 700;
  kegCdMs = 1100;

  stamped = 0;
  kegsCleared = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bison-triple-stamp:rail`);
    for (let i = 0; i < 6; i++) this.spawnCrate();
  }

  private spawnCrate(): void {
    this.crates.push({
      id: this.nextId++,
      x: 75 + this.rng() * (BTS_W - 150),
      y: 70 + this.rng() * 210,
      hp: 2,
      gold: this.rng() < 0.3,
    });
  }

  private spawnKeg(): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.kegs.push({
      id: this.nextId++,
      x: 60 + this.rng() * (BTS_W - 120),
      y: -24,
      vy: 145 + this.rng() * 80 + diff * 85,
      alive: true,
    });
  }

  /** a: 0=steerCart, 1=shootLasso(x,y), 2=tripleSalvo, 3=steerDir(x:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.dirX = x - this.cartX > 12 ? 1 : x - this.cartX < -12 ? -1 : 0;
    } else if (a === 1 && this.fireCdMs <= 0) {
      this.fireCdMs = 240;
      const dx = x - this.cartX, dy = y - (BTS_H - 58), d = Math.max(1, Math.hypot(dx, dy));
      this.lassos.push({ id: this.nextId++, x: this.cartX, y: BTS_H - 64, vx: (dx / d) * 650, vy: (dy / d) * 650, lifeMs: 950 });
    } else if (a === 2 && this.salvoCdMs <= 0) {
      this.salvoCdMs = 3400;
      for (const ang of [-Math.PI / 2 - 0.25, -Math.PI / 2, -Math.PI / 2 + 0.25]) {
        this.lassos.push({ id: this.nextId++, x: this.cartX, y: BTS_H - 64, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700, lifeMs: 950 });
      }
      this.emit('power', Math.round(this.cartX), BTS_H - 80, 75, 'TRIPLE STAMPEDE!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.fireCdMs > 0) this.fireCdMs = Math.max(0, this.fireCdMs - ms);
    if (this.salvoCdMs > 0) this.salvoCdMs = Math.max(0, this.salvoCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.cartX = Math.max(48, Math.min(BTS_W - 48, this.cartX + this.dirX * 360 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.crates.length < 7) { this.spawnCdMs = 750; this.spawnCrate(); }
    this.kegCdMs -= ms;
    if (this.kegCdMs <= 0 && this.kegs.length < 6) { this.kegCdMs = Math.max(650, 1450 - diff * 650); this.spawnKeg(); }

    for (const m of this.lassos) {
      m.x += m.vx * dt; m.y += m.vy * dt; m.lifeMs -= ms;
      for (const c of this.crates) {
        if (c.hp > 0 && Math.hypot(m.x - c.x, m.y - c.y) < 34) {
          c.hp -= 1; m.lifeMs = 0;
          if (c.hp <= 0) {
            this.stamped += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (c.gold ? 220 : 120) * this.streak; this.score += pts;
            this.emit(c.gold ? 'clear' : 'score', Math.round(c.x), Math.round(c.y), pts, c.gold ? `GOLD BRAND +${pts}` : `+${pts}`);
          }
          break;
        }
      }
      if (m.lifeMs <= 0) continue;
      for (const k of this.kegs) {
        if (k.alive && Math.hypot(m.x - k.x, m.y - k.y) < 28) {
          k.alive = false; m.lifeMs = 0; this.kegsCleared += 1;
          const pts = 80 * this.streak; this.score += pts;
          this.emit('hit', Math.round(k.x), Math.round(k.y), pts, `KEG POP +${pts}`);
          break;
        }
      }
    }
    this.lassos = this.lassos.filter((m) => m.lifeMs > 0);
    this.crates = this.crates.filter((c) => c.hp > 0);

    for (const k of this.kegs) {
      k.y += k.vy * dt;
      if (k.y > BTS_H + 30) { k.alive = false; continue; }
      if (this.invulnMs <= 0 && Math.hypot(k.x - this.cartX, k.y - (BTS_H - 58)) < 36) {
        k.alive = false; this.stars -= 1; this.invulnMs = 1500; this.streak = 1;
        this.emit('bad', Math.round(this.cartX), BTS_H - 60, 0, 'KEG BLAST!');
        if (this.stars <= 0) { this.end(); return; }
      }
    }
    this.kegs = this.kegs.filter((k) => k.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.kegs.find((b) => b.y > BTS_H - 220 && Math.abs(b.x - this.cartX) < 70);
    if (danger) {
      if (this.salvoCdMs <= 0) return [2, Math.round(this.cartX), 0];
      return [0, danger.x > BTS_W / 2 ? 180 : BTS_W - 180, 0];
    }
    const target = this.crates[0] ?? this.kegs[0];
    if (target && this.fireCdMs <= 0 && rng() < 0.85) return [1, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { stamped: this.stamped, kegsCleared: this.kegsCleared, starsLeft: this.stars, bestStreak: this.bestStreak };
  }
}

export const BISON_TRIPLE_STAMP = defineTickGame<TickConfigBase, BisonTripleStampSim>({
  meta: {
    id: 'bison-triple-stamp',
    name: 'Bison Triple Stamp',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Canyon Frontier Rail-Turret: dodge Powder Kegs, stamp floating Bison Crates & fire 3-Way Stampede Salvos.',
    instructions: 'Steer Railcar with A/D (avoid Powder Kegs!), Click to shoot Lassos at Crates & Space fires Triple Stampede!',
    controls: 'A/D or Drag steers railcar; Click shoots Lasso; Space fires Triple Stampede.',
    displayOrder: 145,
    width: BTS_W,
    height: BTS_H,
    inputBounds: { aMax: 3, xMax: BTS_W, yMax: BTS_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 79,
    targetScoreByFee: [47558, 63990, 73944, 97802],
    params: {},
  },
  create: (seed, cfg) => new BisonTripleStampSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
