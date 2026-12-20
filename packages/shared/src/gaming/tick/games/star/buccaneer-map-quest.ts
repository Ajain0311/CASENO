import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BUC_W = 960;
export const BUC_H = 560;

export class BuccaneerMapQuestSim extends TickSimBase {
  private readonly rng: () => number;
  ghosts: Array<{ id: number; kind: 'sloop' | 'galleon'; x: number; y: number; hp: number; maxHp: number; radius: number }> = [];
  balls: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  chests: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = BUC_W / 2;
  py = BUC_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = BUC_W * 0.72;
  aimY = BUC_H / 2;
  hasAim = false;

  hulls = 3;
  cannonLv = 1;
  ringCdMs = 0;
  ringFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  sunk = 0;
  chestsFound = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:buccaneer-map:naval`);
    this.spawnGhost('sloop');
    this.spawnGhost('sloop');
  }

  private spawnGhost(force?: 'sloop' | 'galleon'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? BUC_W + 24 : 40 + this.rng() * (BUC_W - 80);
    const y = side === 2 ? -24 : side === 3 ? BUC_H + 24 : 40 + this.rng() * (BUC_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.28 ? 'galleon' : 'sloop');
    const hp = kind === 'galleon' ? 4 : 2;
    this.ghosts.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'galleon' ? 23 : 16 });
  }

  /** a: 0=moveTarget, 1=aim, 2=broadsideRingNova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x; this.aimY = y; this.hasAim = true;
    } else if (a === 2 && this.ringCdMs <= 0) {
      this.ringCdMs = 2400; this.ringFxMs = 340;
      this.invulnMs = Math.max(this.invulnMs, 420);
      for (const g of this.ghosts) if (Math.hypot(g.x - this.px, g.y - this.py) < 220) g.hp -= 3;
      this.emit('power', Math.round(this.px), Math.round(this.py), 50, 'BROADSIDE RING!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.ringCdMs > 0) this.ringCdMs = Math.max(0, this.ringCdMs - ms);
    if (this.ringFxMs > 0) this.ringFxMs = Math.max(0, this.ringFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(36, Math.min(BUC_W - 36, this.px + this.dirX * 240 * dt));
    this.py = Math.max(36, Math.min(BUC_H - 36, this.py + this.dirY * 240 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.ghosts.length < 20) {
      this.spawnCdMs = Math.max(420, 960 - diff * 460);
      this.spawnGhost();
    }

    let aimAngle = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    if (!this.hasAim && this.ghosts.length > 0) {
      let best = this.ghosts[0]!, bestD = Infinity;
      for (const g of this.ghosts) {
        const d = Math.hypot(g.x - this.px, g.y - this.py);
        if (d < bestD) { bestD = d; best = g; }
      }
      aimAngle = Math.atan2(best.y - this.py, best.x - this.px);
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 190;
      const spread = this.cannonLv === 1 ? [0] : this.cannonLv === 2 ? [-0.14, 0.14] : [-0.24, 0, 0.24];
      for (const off of spread) {
        const a = aimAngle + off;
        this.balls.push({ id: this.nextId++, x: this.px, y: this.py, vx: Math.cos(a) * 530, vy: Math.sin(a) * 530, lifeMs: 900 });
      }
    }

    for (const b of this.balls) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.lifeMs -= ms;
      for (const g of this.ghosts) {
        if (g.hp > 0 && Math.hypot(g.x - b.x, g.y - b.y) <= g.radius + 9) { g.hp -= 1; b.lifeMs = 0; break; }
      }
    }
    this.balls = this.balls.filter((b) => b.lifeMs > 0);

    for (const g of this.ghosts) {
      if (g.hp <= 0) {
        this.sunk += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (g.kind === 'galleon' ? 110 : 60) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(g.x), Math.round(g.y), pts, `SUNK +${pts}`);
        if (this.rng() < 0.38) this.chests.push({ id: this.nextId++, x: g.x, y: g.y, upgrade: this.cannonLv < 3 && this.rng() < 0.3, ttlMs: 5500 });
        continue;
      }
      const ang = Math.atan2(this.py - g.y, this.px - g.x);
      const spd = (g.kind === 'galleon' ? 92 : 122) + diff * 48;
      g.x += Math.cos(ang) * spd * dt; g.y += Math.sin(ang) * spd * dt;
      if (this.invulnMs <= 0 && Math.hypot(g.x - this.px, g.y - this.py) < g.radius + 17) {
        this.hulls -= 1; this.invulnMs = 1400; this.streak = 1; g.hp = 0;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'HULL BREACH!');
        if (this.hulls <= 0) { this.end(); return; }
      }
    }
    this.ghosts = this.ghosts.filter((g) => g.hp > 0);

    for (const c of this.chests) {
      c.ttlMs -= ms;
      if (Math.hypot(c.x - this.px, c.y - this.py) < 34) {
        c.ttlMs = 0; this.chestsFound += 1;
        if (c.upgrade) this.cannonLv = Math.min(3, this.cannonLv + 1);
        const pts = 55 * this.streak;
        this.score += pts;
        this.emit('good', Math.round(c.x), Math.round(c.y), pts, c.upgrade ? 'TRIPLE CANNONS!' : `CHEST +${pts}`);
      }
    }
    this.chests = this.chests.filter((c) => c.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let ex = 0, ey = 0, danger = 0;
    for (const g of this.ghosts) {
      const dx = this.px - g.x, dy = this.py - g.y, d = Math.hypot(dx, dy);
      if (d < 170 && d > 1) { ex += (dx / d) * (170 - d); ey += (dy / d) * (170 - d); danger += 1; }
    }
    if (danger >= 2 && this.ringCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (danger > 0) { const l = Math.max(1, Math.hypot(ex, ey)); return [3, Math.round((ex / l) * 100 + 100), Math.round((ey / l) * 100 + 100)]; }
    if (this.ghosts.length > 0 && rng() < 0.7) return [1, Math.round(this.ghosts[0]!.x), Math.round(this.ghosts[0]!.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { sunk: this.sunk, chestsFound: this.chestsFound, hullsLeft: this.hulls, bestStreak: this.bestStreak };
  }
}

export const BUCCANEER_MAP_QUEST = defineTickGame<TickConfigBase, BuccaneerMapQuestSim>({
  meta: {
    id: 'buccaneer-map-quest',
    name: 'Buccaneer Map Quest',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 360° Corsair Armada: blast Ghost Galleons, upgrade to Triple Gold Cannons & trigger Broadside Nova Rings.',
    instructions: 'Sail in 360° with WASD/drag dodging Ghost Ships! Aim cannons with cursor, collect Chests for Triple Spread & Space fires Broadside Ring.',
    controls: 'WASD/Arrows or drag to sail; cursor aims cannons; Space/Shift for Broadside Ring.',
    displayOrder: 176,
    width: BUC_W,
    height: BUC_H,
    inputBounds: { aMax: 3, xMax: BUC_W, yMax: BUC_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    targetScoreByFee: [82395, 87410, 90449, 95955],
    params: {},
  },
  create: (seed, cfg) => new BuccaneerMapQuestSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
