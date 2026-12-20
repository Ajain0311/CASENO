import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TIGER_W = 960;
export const TIGER_H = 560;

export class BengalTigerTrailSim extends TickSimBase {
  private readonly rng: () => number;
  bushes: Array<{ x: number; y: number; r: number }> = [
    { x: 180, y: 160, r: 46 },
    { x: 480, y: 130, r: 46 },
    { x: 770, y: 170, r: 46 },
    { x: 250, y: 410, r: 46 },
    { x: 670, y: 400, r: 46 },
  ];
  preys: Array<{ id: number; kind: 'drone' | 'relic'; x: number; y: number; vx: number; vy: number; alive: boolean }> = [];
  lights: Array<{ x: number; y: number; angle: number; speed: number }> = [
    { x: 340, y: 270, angle: 0, speed: 1.15 },
    { x: 620, y: 280, angle: Math.PI, speed: -1.25 },
  ];
  nextId = 1;

  tx = 180;
  ty = 160;
  tvx = 0;
  tvy = 0;
  dirX = 0;
  dirY = 0;
  pounceMs = 0;
  pounceCdMs = 0;

  hearts = 3;
  alertMs = 0;
  invulnMs = 0;
  ambushes = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 700;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bengal-tiger:pounce`);
    for (let i = 0; i < 4; i += 1) this.spawnTarget();
  }

  private spawnTarget(): void {
    const relic = this.rng() < 0.35;
    this.preys.push({
      id: this.nextId++,
      kind: relic ? 'relic' : 'drone',
      x: 110 + this.rng() * (TIGER_W - 220),
      y: 90 + this.rng() * (TIGER_H - 180),
      vx: relic ? 0 : (this.rng() - 0.5) * 95,
      vy: relic ? 0 : (this.rng() - 0.5) * 95,
      alive: true,
    });
  }

  isStealthed(): boolean {
    if (this.pounceMs > 0) return true;
    return this.bushes.some((b) => Math.hypot(this.tx - b.x, this.ty - b.y) <= b.r);
  }

  /** a: 0=creepTarget(x,y), 1=pounceAt(x,y), 2=creepVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.tx, dy = y - this.ty, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      if (this.pounceCdMs <= 0) {
        this.pounceCdMs = 720;
        this.pounceMs = 280;
        const dx = x - this.tx, dy = y - this.ty, d = Math.max(1, Math.hypot(dx, dy));
        this.tvx = (dx / d) * 680;
        this.tvy = (dy / d) * 680;
        this.emit('good', Math.round(this.tx), Math.round(this.ty), 0, 'POUNCE!');
      }
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.pounceMs > 0) this.pounceMs = Math.max(0, this.pounceMs - ms);
    if (this.pounceCdMs > 0) this.pounceCdMs = Math.max(0, this.pounceCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.pounceMs <= 0) {
      this.tvx += (this.dirX * 205 - this.tvx) * Math.min(1, dt * 10);
      this.tvy += (this.dirY * 205 - this.tvy) * Math.min(1, dt * 10);
    }
    this.tx = Math.max(36, Math.min(TIGER_W - 36, this.tx + this.tvx * dt));
    this.ty = Math.max(36, Math.min(TIGER_H - 36, this.ty + this.tvy * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.preys.length < 7) {
      this.spawnCdMs = Math.max(850, 1500 - diff * 500);
      this.spawnTarget();
    }

    for (const p of this.preys) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 60 || p.x > TIGER_W - 60) p.vx *= -1;
      if (p.y < 60 || p.y > TIGER_H - 60) p.vy *= -1;

      if (Math.hypot(p.x - this.tx, p.y - this.ty) < (this.pounceMs > 0 ? 44 : 28)) {
        p.alive = false;
        this.ambushes += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const mult = this.pounceMs > 0 ? 2 : 1;
        const pts = (p.kind === 'relic' ? 110 : 75) * mult * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(p.x), Math.round(p.y), pts, this.pounceMs > 0 ? `AMBUSH +${pts}` : `+${pts}`);
      }
    }

    // Sweeping spotlight patrol
    let spotted = false;
    for (const l of this.lights) {
      l.angle += l.speed * (1 + diff * 0.55) * dt;
      const dx = this.tx - l.x, dy = this.ty - l.y, d = Math.hypot(dx, dy);
      if (d < 210 && !this.isStealthed()) {
        const angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - l.angle), Math.cos(Math.atan2(dy, dx) - l.angle)));
        if (angDiff < 0.38) spotted = true;
      }
    }

    if (spotted && this.invulnMs <= 0) {
      this.alertMs += ms;
      if (this.alertMs >= 520) {
        this.alertMs = 0;
        this.hearts -= 1;
        this.invulnMs = 1400;
        this.streak = 1;
        this.emit('bad', Math.round(this.tx), Math.round(this.ty), 0, 'SPOTTED!');
        if (this.hearts <= 0) this.end();
      }
    } else {
      this.alertMs = Math.max(0, this.alertMs - ms * 1.4);
    }

    this.preys = this.preys.filter((p) => p.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const p = this.preys[0];
    if (!p) return null;
    if (this.pounceCdMs <= 0 && Math.hypot(p.x - this.tx, p.y - this.ty) < 230 && rng() > 0.2) {
      return [1, Math.round(p.x), Math.round(p.y)];
    }
    return [0, Math.round(p.x), Math.round(p.y)];
  }

  summary(): Record<string, unknown> {
    return { ambushes: this.ambushes, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const BENGAL_TIGER_TRAIL = defineTickGame<TickConfigBase, BengalTigerTrailSim>({
  meta: {
    id: 'bengal-tiger-trail',
    name: 'Bengal Tiger Trail',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Stealth predator pounce: hide in emerald jungle foliage, charge crimson pounce ambushes for 2x points, and dodge sweeping searchlights.',
    instructions: 'Creep between emerald bushes to stay hidden, then Click / press Space toward targets to launch a 2x Predator Pounce! Avoid spotlight locks.',
    controls: 'WASD to stalk; Click toward prey (or Space) to Predator Pounce.',
    displayOrder: 131,
    width: TIGER_W,
    height: TIGER_H,
    inputBounds: { aMax: 2, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 16,
    scorePercent: 75,
    targetScoreByFee: [86618, 90311, 92860, 97950],
    params: {},
  },
  create: (seed, cfg) => new BengalTigerTrailSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 210 === 0 ? sim.botNextAction(rng) : null),
});
