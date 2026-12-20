import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WGW_W = 960;
export const WGW_H = 560;

export class WinterGiftWorkshopSim extends TickSimBase {
  private readonly rng: () => number;
  crates: Array<{ id: number; x: number; y: number; hp: number; gold: boolean }> = [];
  bombs: Array<{ id: number; x: number; y: number; vy: number; alive: boolean }> = [];
  magnets: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  nextId = 1;

  cartX = WGW_W / 2;
  dirX = 0;
  fireCdMs = 0;
  ribbonCdMs = 0;
  invulnMs = 0;
  bells = 3;
  spawnCdMs = 700;
  bombCdMs = 1100;

  giftsPacked = 0;
  bombsCleared = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:winter-gift-workshop:cart`);
    for (let i = 0; i < 6; i++) this.spawnCrate();
  }

  private spawnCrate(): void {
    this.crates.push({
      id: this.nextId++,
      x: 75 + this.rng() * (WGW_W - 150),
      y: 70 + this.rng() * 210,
      hp: 2,
      gold: this.rng() < 0.3,
    });
  }

  private spawnBomb(): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.bombs.push({
      id: this.nextId++,
      x: 60 + this.rng() * (WGW_W - 120),
      y: -24,
      vy: 145 + this.rng() * 80 + diff * 85,
      alive: true,
    });
  }

  /** a: 0=steerCart, 1=shootMagnet(x,y), 2=tripleRibbon, 3=steerDir(x:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.dirX = x - this.cartX > 12 ? 1 : x - this.cartX < -12 ? -1 : 0;
    } else if (a === 1 && this.fireCdMs <= 0) {
      this.fireCdMs = 240;
      const dx = x - this.cartX, dy = y - (WGW_H - 58), d = Math.max(1, Math.hypot(dx, dy));
      this.magnets.push({ id: this.nextId++, x: this.cartX, y: WGW_H - 64, vx: (dx / d) * 650, vy: (dy / d) * 650, lifeMs: 950 });
    } else if (a === 2 && this.ribbonCdMs <= 0) {
      this.ribbonCdMs = 3400;
      for (const ang of [-Math.PI / 2 - 0.25, -Math.PI / 2, -Math.PI / 2 + 0.25]) {
        this.magnets.push({ id: this.nextId++, x: this.cartX, y: WGW_H - 64, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700, lifeMs: 950 });
      }
      this.emit('power', Math.round(this.cartX), WGW_H - 80, 75, 'RIBBON SALVO!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.fireCdMs > 0) this.fireCdMs = Math.max(0, this.fireCdMs - ms);
    if (this.ribbonCdMs > 0) this.ribbonCdMs = Math.max(0, this.ribbonCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.cartX = Math.max(48, Math.min(WGW_W - 48, this.cartX + this.dirX * 360 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.crates.length < 7) { this.spawnCdMs = 750; this.spawnCrate(); }
    this.bombCdMs -= ms;
    if (this.bombCdMs <= 0 && this.bombs.length < 6) { this.bombCdMs = Math.max(650, 1450 - diff * 650); this.spawnBomb(); }

    for (const m of this.magnets) {
      m.x += m.vx * dt; m.y += m.vy * dt; m.lifeMs -= ms;
      for (const c of this.crates) {
        if (c.hp > 0 && Math.hypot(m.x - c.x, m.y - c.y) < 34) {
          c.hp -= 1; m.lifeMs = 0;
          if (c.hp <= 0) {
            this.giftsPacked += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (c.gold ? 220 : 120) * this.streak; this.score += pts;
            this.emit(c.gold ? 'clear' : 'score', Math.round(c.x), Math.round(c.y), pts, c.gold ? `GOLD GIFT +${pts}` : `+${pts}`);
          }
          break;
        }
      }
      if (m.lifeMs <= 0) continue;
      for (const b of this.bombs) {
        if (b.alive && Math.hypot(m.x - b.x, m.y - b.y) < 28) {
          b.alive = false; m.lifeMs = 0; this.bombsCleared += 1;
          const pts = 80 * this.streak; this.score += pts;
          this.emit('hit', Math.round(b.x), Math.round(b.y), pts, `BONK +${pts}`);
          break;
        }
      }
    }
    this.magnets = this.magnets.filter((m) => m.lifeMs > 0);
    this.crates = this.crates.filter((c) => c.hp > 0);

    for (const b of this.bombs) {
      b.y += b.vy * dt;
      if (b.y > WGW_H + 30) { b.alive = false; continue; }
      if (this.invulnMs <= 0 && Math.hypot(b.x - this.cartX, b.y - (WGW_H - 58)) < 36) {
        b.alive = false; this.bells -= 1; this.invulnMs = 1500; this.streak = 1;
        this.emit('bad', Math.round(this.cartX), WGW_H - 60, 0, 'NUTCRACKER CRASH!');
        if (this.bells <= 0) { this.end(); return; }
      }
    }
    this.bombs = this.bombs.filter((b) => b.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.bombs.find((b) => b.y > WGW_H - 220 && Math.abs(b.x - this.cartX) < 70);
    if (danger) {
      if (this.ribbonCdMs <= 0) return [2, Math.round(this.cartX), 0];
      return [0, danger.x > WGW_W / 2 ? 180 : WGW_W - 180, 0];
    }
    const target = this.crates[0] ?? this.bombs[0];
    if (target && this.fireCdMs <= 0 && rng() < 0.85) return [1, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { giftsPacked: this.giftsPacked, bombsCleared: this.bombsCleared, bellsLeft: this.bells, bestStreak: this.bestStreak };
  }
}

export const WINTER_GIFT_WORKSHOP = defineTickGame<TickConfigBase, WinterGiftWorkshopSim>({
  meta: {
    id: 'winter-gift-workshop',
    name: 'Winter Gift Workshop',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Toymaker Magnet Cart: steer beneath elf conveyors dodging falling Nutcrackers & packing Ribboned Gift Crates.',
    instructions: 'Steer Toy Cart with A/D (avoid Nutcrackers!), Click to fire Magnets at Gift Crates & Space unleashes 3-Way Ribbon Salvo!',
    controls: 'A/D or Drag steers cart; Click throws Magnet; Space fires Triple Ribbon Salvo.',
    displayOrder: 119,
    width: WGW_W,
    height: WGW_H,
    inputBounds: { aMax: 3, xMax: WGW_W, yMax: WGW_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 96,
    targetScoreByFee: [51072, 63648, 76815, 98746],
    params: {},
  },
  create: (seed, cfg) => new WinterGiftWorkshopSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
