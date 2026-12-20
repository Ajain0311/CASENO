import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CITY_W = 960;
export const CITY_H = 560;

export class CityBlockRouteSim extends TickSimBase {
  private readonly rng: () => number;
  pads: Array<{ id: number; x: number; y: number; express: boolean; ttlMs: number }> = [];
  parcels: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  trolleys: Array<{ id: number; x: number; y: number; vx: number; vy: number; alive: boolean }> = [];
  nextId = 1;

  bx = CITY_W / 2;
  by = CITY_H / 2;
  dirX = 0;
  dirY = 0;
  fireCdMs = 0;
  invulnMs = 0;
  hulls = 3;
  spawnCdMs = 600;
  trolleyCdMs = 1300;

  delivered = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:city-block-route:metro`);
    this.spawnPad();
    this.spawnPad();
    this.spawnTrolley();
  }

  private spawnPad(): void {
    this.pads.push({
      id: this.nextId++,
      x: 90 + this.rng() * (CITY_W - 180),
      y: 80 + this.rng() * (CITY_H - 160),
      express: this.rng() < 0.3,
      ttlMs: 8500,
    });
  }

  private spawnTrolley(): void {
    const horiz = this.rng() < 0.5;
    if (horiz) {
      const fromLeft = this.rng() < 0.5;
      this.trolleys.push({ id: this.nextId++, x: fromLeft ? -30 : CITY_W + 30, y: 80 + this.rng() * (CITY_H - 160), vx: (fromLeft ? 1 : -1) * (135 + this.rng() * 75), vy: 0, alive: true });
    } else {
      const fromTop = this.rng() < 0.5;
      this.trolleys.push({ id: this.nextId++, x: 90 + this.rng() * (CITY_W - 180), y: fromTop ? -30 : CITY_H + 30, vx: 0, vy: (fromTop ? 1 : -1) * (120 + this.rng() * 65), alive: true });
    }
  }

  /** a: 0=steerTarget(x,y), 1=launchParcelAt(x,y), 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.bx, dy = y - this.by, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.fireCdMs <= 0) {
      this.fireCdMs = 300;
      const dx = x - this.bx, dy = y - this.by, d = Math.max(1, Math.hypot(dx, dy));
      this.parcels.push({ id: this.nextId++, x: this.bx, y: this.by, vx: (dx / d) * 620, vy: (dy / d) * 620, lifeMs: 900 });
      this.emit('hit', Math.round(this.bx), Math.round(this.by), 0, 'DISPATCH!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.fireCdMs > 0) this.fireCdMs = Math.max(0, this.fireCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.bx = Math.max(36, Math.min(CITY_W - 36, this.bx + this.dirX * 275 * dt));
    this.by = Math.max(36, Math.min(CITY_H - 36, this.by + this.dirY * 275 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.pads.length < 5) { this.spawnCdMs = 950; this.spawnPad(); }
    this.trolleyCdMs -= ms;
    if (this.trolleyCdMs <= 0 && this.trolleys.length < 7) { this.trolleyCdMs = Math.max(850, 1900 - diff * 850); this.spawnTrolley(); }

    for (const p of this.parcels) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.lifeMs -= ms;
      for (const pad of this.pads) {
        if (pad.ttlMs > 0 && Math.hypot(p.x - pad.x, p.y - pad.y) < 38) {
          pad.ttlMs = 0; p.lifeMs = 0;
          this.delivered += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (pad.express ? 180 : 105) * this.streak;
          this.score += pts;
          this.emit(pad.express ? 'clear' : 'score', Math.round(pad.x), Math.round(pad.y), pts, pad.express ? `EXPRESS +${pts}` : `DROP +${pts}`);
          break;
        }
      }
    }
    this.parcels = this.parcels.filter((p) => p.lifeMs > 0);
    for (const pad of this.pads) pad.ttlMs -= ms;
    this.pads = this.pads.filter((p) => p.ttlMs > 0);

    for (const tr of this.trolleys) {
      tr.x += tr.vx * (1 + diff * 0.45) * dt;
      tr.y += tr.vy * (1 + diff * 0.45) * dt;
      if (tr.x < -50 || tr.x > CITY_W + 50 || tr.y < -50 || tr.y > CITY_H + 50) { tr.alive = false; continue; }
      if (this.invulnMs <= 0 && Math.hypot(tr.x - this.bx, tr.y - this.by) < 32) {
        this.hulls -= 1; this.invulnMs = 1400; this.streak = 1; tr.alive = false;
        this.emit('bad', Math.round(this.bx), Math.round(this.by), 0, 'METRO CRASH!');
        if (this.hulls <= 0) { this.end(); return; }
      }
    }
    this.trolleys = this.trolleys.filter((t) => t.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const pad = this.pads[0];
    if (pad && this.fireCdMs <= 0 && rng() < 0.85) return [1, Math.round(pad.x), Math.round(pad.y)];
    return [0, Math.round(CITY_W / 2 + (rng() - 0.5) * 320), Math.round(CITY_H / 2 + (rng() - 0.5) * 200)];
  }

  summary(): Record<string, unknown> {
    return { delivered: this.delivered, hullsLeft: this.hulls, bestStreak: this.bestStreak };
  }
}

export const CITY_BLOCK_ROUTE = defineTickGame<TickConfigBase, CityBlockRouteSim>({
  meta: {
    id: 'city-block-route',
    name: 'City Block Route',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Neon Metro Express Bike: weave past oncoming Metro Trolleys while firing Parcels cleanly onto Skyline Drop Pads.',
    instructions: 'Pilot your hover-bike with WASD/Arrows avoiding crossing Metro Trolleys, and Click/Space toward glowing Drop Pads to dispatch Parcels!',
    controls: 'WASD/Arrows or drag to move; Click/Space to fire Express Parcel toward cursor.',
    displayOrder: 165,
    width: CITY_W,
    height: CITY_H,
    inputBounds: { aMax: 2, xMax: CITY_W, yMax: CITY_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 77,
    targetScoreByFee: [94456, 97297, 97512, 98903],
    params: {},
  },
  create: (seed, cfg) => new CityBlockRouteSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
