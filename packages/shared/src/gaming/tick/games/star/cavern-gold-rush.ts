import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CAVERN_W = 960;
export const CAVERN_H = 560;

export class CavernGoldRushSim extends TickSimBase {
  private readonly rng: () => number;
  seams: Array<{ id: number; x: number; y: number; hp: number; gold: boolean }> = [];
  rocks: Array<{ id: number; x: number; y: number; vy: number; alive: boolean }> = [];
  picks: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  nextId = 1;

  cartX = CAVERN_W / 2;
  dirX = 0;
  fireCdMs = 0;
  drillCdMs = 0;
  invulnMs = 0;
  wheels = 3;
  spawnCdMs = 700;
  rockCdMs = 1100;

  seamsMined = 0;
  rocksCrushed = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:cavern-gold-rush:cart`);
    for (let i = 0; i < 6; i++) this.spawnSeam();
  }

  private spawnSeam(): void {
    this.seams.push({
      id: this.nextId++,
      x: 75 + this.rng() * (CAVERN_W - 150),
      y: 70 + this.rng() * 210,
      hp: 2,
      gold: this.rng() < 0.3,
    });
  }

  private spawnRock(): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.rocks.push({
      id: this.nextId++,
      x: 60 + this.rng() * (CAVERN_W - 120),
      y: -24,
      vy: 145 + this.rng() * 80 + diff * 85,
      alive: true,
    });
  }

  /** a: 0=steerCart(x:0..CAVERN_W), 1=throwPick(x,y), 2=seismicDrill, 3=steerDir(x:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.dirX = x - this.cartX > 12 ? 1 : x - this.cartX < -12 ? -1 : 0;
    } else if (a === 1 && this.fireCdMs <= 0) {
      this.fireCdMs = 240;
      const dx = x - this.cartX, dy = y - (CAVERN_H - 58), d = Math.max(1, Math.hypot(dx, dy));
      this.picks.push({ id: this.nextId++, x: this.cartX, y: CAVERN_H - 64, vx: (dx / d) * 650, vy: (dy / d) * 650, lifeMs: 950 });
    } else if (a === 2 && this.drillCdMs <= 0) {
      this.drillCdMs = 3400;
      for (const ang of [-Math.PI / 2 - 0.25, -Math.PI / 2, -Math.PI / 2 + 0.25]) {
        this.picks.push({ id: this.nextId++, x: this.cartX, y: CAVERN_H - 64, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700, lifeMs: 950 });
      }
      this.emit('power', Math.round(this.cartX), CAVERN_H - 80, 75, 'SEISMIC DRILL!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.fireCdMs > 0) this.fireCdMs = Math.max(0, this.fireCdMs - ms);
    if (this.drillCdMs > 0) this.drillCdMs = Math.max(0, this.drillCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.cartX = Math.max(48, Math.min(CAVERN_W - 48, this.cartX + this.dirX * 360 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.seams.length < 7) { this.spawnCdMs = 750; this.spawnSeam(); }
    this.rockCdMs -= ms;
    if (this.rockCdMs <= 0 && this.rocks.length < 6) { this.rockCdMs = Math.max(650, 1450 - diff * 650); this.spawnRock(); }

    for (const p of this.picks) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.lifeMs -= ms;
      for (const s of this.seams) {
        if (s.hp > 0 && Math.hypot(p.x - s.x, p.y - s.y) < 34) {
          s.hp -= 1; p.lifeMs = 0;
          if (s.hp <= 0) {
            this.seamsMined += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (s.gold ? 220 : 120) * this.streak; this.score += pts;
            this.emit(s.gold ? 'clear' : 'score', Math.round(s.x), Math.round(s.y), pts, s.gold ? `GOLD VEIN +${pts}` : `+${pts}`);
          }
          break;
        }
      }
      if (p.lifeMs <= 0) continue;
      for (const r of this.rocks) {
        if (r.alive && Math.hypot(p.x - r.x, p.y - r.y) < 28) {
          r.alive = false; p.lifeMs = 0; this.rocksCrushed += 1;
          const pts = 80 * this.streak; this.score += pts;
          this.emit('hit', Math.round(r.x), Math.round(r.y), pts, `CRUSH +${pts}`);
          break;
        }
      }
    }
    this.picks = this.picks.filter((p) => p.lifeMs > 0);
    this.seams = this.seams.filter((s) => s.hp > 0);

    for (const r of this.rocks) {
      r.y += r.vy * dt;
      if (r.y > CAVERN_H + 30) { r.alive = false; continue; }
      if (this.invulnMs <= 0 && Math.hypot(r.x - this.cartX, r.y - (CAVERN_H - 58)) < 36) {
        r.alive = false; this.wheels -= 1; this.invulnMs = 1500; this.streak = 1;
        this.emit('bad', Math.round(this.cartX), CAVERN_H - 60, 0, 'CAVE BOULDER!');
        if (this.wheels <= 0) { this.end(); return; }
      }
    }
    this.rocks = this.rocks.filter((r) => r.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.rocks.find((r) => r.y > CAVERN_H - 220 && Math.abs(r.x - this.cartX) < 70);
    if (danger) {
      if (this.drillCdMs <= 0) return [2, Math.round(this.cartX), 0];
      return [0, danger.x > CAVERN_W / 2 ? 180 : CAVERN_W - 180, 0];
    }
    const target = this.seams[0] ?? this.rocks[0];
    if (target && this.fireCdMs <= 0 && rng() < 0.85) return [1, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { seamsMined: this.seamsMined, rocksCrushed: this.rocksCrushed, wheelsLeft: this.wheels, bestStreak: this.bestStreak };
  }
}

export const CAVERN_GOLD_RUSH = defineTickGame<TickConfigBase, CavernGoldRushSim>({
  meta: {
    id: 'cavern-gold-rush',
    name: 'Cavern Gold Rush',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Sonic Pickaxe Ore Cart: roll along cavern rails dodging Cave Boulders while firing Pickaxes into glistening Gold Veins.',
    instructions: 'Steer Ore Cart with A/D (avoid falling Cave Boulders!), Click to fire Pickaxes at Ore Veins & Space unleashes Seismic Drill!',
    controls: 'A/D or Drag to steer cart; Click to throw Pickaxe; Space for Seismic Drill.',
    displayOrder: 118,
    width: CAVERN_W,
    height: CAVERN_H,
    inputBounds: { aMax: 3, xMax: CAVERN_W, yMax: CAVERN_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 82,
    targetScoreByFee: [58499, 70815, 77300, 98138],
    params: {},
  },
  create: (seed, cfg) => new CavernGoldRushSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
