import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const GFC_W = 960;
export const GFC_H = 560;

export class GlobalFootballCupSim extends TickSimBase {
  private readonly rng: () => number;
  targets: Array<{ id: number; x: number; y: number; hp: number; gold: boolean }> = [];
  cards: Array<{ id: number; x: number; y: number; vy: number; alive: boolean }> = [];
  balls: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  nextId = 1;

  strikerX = GFC_W / 2;
  dirX = 0;
  fireCdMs = 0;
  salvoCdMs = 0;
  invulnMs = 0;
  trophies = 3;
  spawnCdMs = 700;
  cardCdMs = 1100;

  goals = 0;
  cardsCleared = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:global-football-cup:pitch`);
    for (let i = 0; i < 6; i++) this.spawnTarget();
  }

  private spawnTarget(): void {
    this.targets.push({
      id: this.nextId++,
      x: 75 + this.rng() * (GFC_W - 150),
      y: 70 + this.rng() * 210,
      hp: 2,
      gold: this.rng() < 0.3,
    });
  }

  private spawnCard(): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.cards.push({
      id: this.nextId++,
      x: 60 + this.rng() * (GFC_W - 120),
      y: -24,
      vy: 145 + this.rng() * 80 + diff * 85,
      alive: true,
    });
  }

  /** a: 0=steerStriker, 1=shootBall(x,y), 2=hatTrickSalvo, 3=steerDir(x:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.dirX = x - this.strikerX > 12 ? 1 : x - this.strikerX < -12 ? -1 : 0;
    } else if (a === 1 && this.fireCdMs <= 0) {
      this.fireCdMs = 240;
      const dx = x - this.strikerX, dy = y - (GFC_H - 58), d = Math.max(1, Math.hypot(dx, dy));
      this.balls.push({ id: this.nextId++, x: this.strikerX, y: GFC_H - 64, vx: (dx / d) * 650, vy: (dy / d) * 650, lifeMs: 950 });
    } else if (a === 2 && this.salvoCdMs <= 0) {
      this.salvoCdMs = 3400;
      for (const ang of [-Math.PI / 2 - 0.25, -Math.PI / 2, -Math.PI / 2 + 0.25]) {
        this.balls.push({ id: this.nextId++, x: this.strikerX, y: GFC_H - 64, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700, lifeMs: 950 });
      }
      this.emit('power', Math.round(this.strikerX), GFC_H - 80, 75, 'HAT-TRICK VOLLEY!');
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

    this.strikerX = Math.max(48, Math.min(GFC_W - 48, this.strikerX + this.dirX * 360 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.targets.length < 7) { this.spawnCdMs = 750; this.spawnTarget(); }
    this.cardCdMs -= ms;
    if (this.cardCdMs <= 0 && this.cards.length < 6) { this.cardCdMs = Math.max(650, 1450 - diff * 650); this.spawnCard(); }

    for (const m of this.balls) {
      m.x += m.vx * dt; m.y += m.vy * dt; m.lifeMs -= ms;
      for (const c of this.targets) {
        if (c.hp > 0 && Math.hypot(m.x - c.x, m.y - c.y) < 34) {
          c.hp -= 1; m.lifeMs = 0;
          if (c.hp <= 0) {
            this.goals += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (c.gold ? 220 : 120) * this.streak; this.score += pts;
            this.emit(c.gold ? 'clear' : 'score', Math.round(c.x), Math.round(c.y), pts, c.gold ? `WORLD CUP +${pts}` : `GOAL +${pts}`);
          }
          break;
        }
      }
      if (m.lifeMs <= 0) continue;
      for (const k of this.cards) {
        if (k.alive && Math.hypot(m.x - k.x, m.y - k.y) < 28) {
          k.alive = false; m.lifeMs = 0; this.cardsCleared += 1;
          const pts = 80 * this.streak; this.score += pts;
          this.emit('hit', Math.round(k.x), Math.round(k.y), pts, `CLEARED +${pts}`);
          break;
        }
      }
    }
    this.balls = this.balls.filter((m) => m.lifeMs > 0);
    this.targets = this.targets.filter((c) => c.hp > 0);

    for (const k of this.cards) {
      k.y += k.vy * dt;
      if (k.y > GFC_H + 30) { k.alive = false; continue; }
      if (this.invulnMs <= 0 && Math.hypot(k.x - this.strikerX, k.y - (GFC_H - 58)) < 36) {
        k.alive = false; this.trophies -= 1; this.invulnMs = 1500; this.streak = 1;
        this.emit('bad', Math.round(this.strikerX), GFC_H - 60, 0, 'RED CARD FOUL!');
        if (this.trophies <= 0) { this.end(); return; }
      }
    }
    this.cards = this.cards.filter((k) => k.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.cards.find((b) => b.y > GFC_H - 220 && Math.abs(b.x - this.strikerX) < 70);
    if (danger) {
      if (this.salvoCdMs <= 0) return [2, Math.round(this.strikerX), 0];
      return [0, danger.x > GFC_W / 2 ? 180 : GFC_W - 180, 0];
    }
    const target = this.targets[0] ?? this.cards[0];
    if (target && this.fireCdMs <= 0 && rng() < 0.85) return [1, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { goals: this.goals, cardsCleared: this.cardsCleared, trophiesLeft: this.trophies, bestStreak: this.bestStreak };
  }
}

export const GLOBAL_FOOTBALL_CUP = defineTickGame<TickConfigBase, GlobalFootballCupSim>({
  meta: {
    id: 'global-football-cup',
    name: 'Global Football Cup',
    category: 'sports',
    engineVersion: '1.0.0',
    description: 'Stadium Volley Striker: dodge falling Red Cards, strike Trophy Targets & fire 3-Ball Hat-Trick Volleys.',
    instructions: 'Sprint pitch-side with A/D (avoid Red Cards!), Click to fire Match Balls & Space unleashes Hat-Trick Volley!',
    controls: 'A/D or Drag sprints; Click shoots Match Ball; Space fires Hat-Trick Volley.',
    displayOrder: 122,
    width: GFC_W,
    height: GFC_H,
    inputBounds: { aMax: 3, xMax: GFC_W, yMax: GFC_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 92,
    targetScoreByFee: [52219, 61732, 73247, 98348],
    params: {},
  },
  create: (seed, cfg) => new GlobalFootballCupSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
