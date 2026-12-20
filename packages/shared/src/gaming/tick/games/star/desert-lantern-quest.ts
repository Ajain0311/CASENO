import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const DESERT_W = 960;
export const DESERT_H = 560;

export class DesertLanternQuestSim extends TickSimBase {
  private readonly rng: () => number;
  foes: Array<{ id: number; kind: 'djinn' | 'golem' | 'shrine'; x: number; y: number; hp: number; maxHp: number; radius: number }> = [];
  bolts: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  vials: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = DESERT_W / 2;
  py = DESERT_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = DESERT_W * 0.75;
  aimY = DESERT_H / 2;
  hasAim = false;

  hearts = 3;
  flameLv = 1;
  stormCdMs = 0;
  stormFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  slain = 0;
  shrinesLit = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:desert-lantern:arena`);
    this.spawnFoe('djinn');
    this.spawnFoe('shrine');
  }

  private spawnFoe(force?: 'djinn' | 'golem' | 'shrine'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (force === 'shrine' || (!force && this.rng() < 0.22)) {
      this.foes.push({ id: this.nextId++, kind: 'shrine', x: 90 + this.rng() * (DESERT_W - 180), y: 80 + this.rng() * (DESERT_H - 160), hp: 2, maxHp: 2, radius: 20 });
      return;
    }
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? DESERT_W + 24 : 40 + this.rng() * (DESERT_W - 80);
    const y = side === 2 ? -24 : side === 3 ? DESERT_H + 24 : 40 + this.rng() * (DESERT_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.26 ? 'golem' : 'djinn');
    const hp = kind === 'golem' ? 4 : 2;
    this.foes.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'golem' ? 22 : 16 });
  }

  /** a: 0=moveTarget, 1=aim, 2=sandstormNova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x; this.aimY = y; this.hasAim = true;
    } else if (a === 2 && this.stormCdMs <= 0) {
      this.stormCdMs = 2400; this.stormFxMs = 340;
      this.invulnMs = Math.max(this.invulnMs, 420);
      for (const f of this.foes) if (Math.hypot(f.x - this.px, f.y - this.py) < 220) f.hp -= 3;
      this.emit('power', Math.round(this.px), Math.round(this.py), 50, 'SANDSTORM NOVA!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.stormCdMs > 0) this.stormCdMs = Math.max(0, this.stormCdMs - ms);
    if (this.stormFxMs > 0) this.stormFxMs = Math.max(0, this.stormFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(36, Math.min(DESERT_W - 36, this.px + this.dirX * 235 * dt));
    this.py = Math.max(36, Math.min(DESERT_H - 36, this.py + this.dirY * 235 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.foes.length < 20) {
      this.spawnCdMs = Math.max(420, 960 - diff * 460);
      this.spawnFoe();
    }

    let aimAngle = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    if (!this.hasAim && this.foes.length > 0) {
      let best = this.foes[0]!, bestD = Infinity;
      for (const f of this.foes) {
        const d = Math.hypot(f.x - this.px, f.y - this.py);
        if (d < bestD) { bestD = d; best = f; }
      }
      aimAngle = Math.atan2(best.y - this.py, best.x - this.px);
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 190;
      const spread = this.flameLv === 1 ? [0] : this.flameLv === 2 ? [-0.14, 0.14] : [-0.24, 0, 0.24];
      for (const off of spread) {
        const a = aimAngle + off;
        this.bolts.push({ id: this.nextId++, x: this.px, y: this.py, vx: Math.cos(a) * 530, vy: Math.sin(a) * 530, lifeMs: 900 });
      }
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.lifeMs -= ms;
      for (const f of this.foes) {
        if (f.hp > 0 && Math.hypot(f.x - b.x, f.y - b.y) <= f.radius + 9) { f.hp -= 1; b.lifeMs = 0; break; }
      }
    }
    this.bolts = this.bolts.filter((b) => b.lifeMs > 0);

    for (const f of this.foes) {
      if (f.hp <= 0) {
        this.slain += 1;
        if (f.kind === 'shrine') this.shrinesLit += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (f.kind === 'shrine' ? 140 : f.kind === 'golem' ? 95 : 55) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(f.x), Math.round(f.y), pts, f.kind === 'shrine' ? `SHRINE LIT +${pts}` : `+${pts}`);
        if (this.rng() < 0.35) this.vials.push({ id: this.nextId++, x: f.x, y: f.y, upgrade: this.flameLv < 3 && this.rng() < 0.3, ttlMs: 5500 });
        continue;
      }
      if (f.kind !== 'shrine') {
        const ang = Math.atan2(this.py - f.y, this.px - f.x);
        const spd = (f.kind === 'golem' ? 92 : 122) + diff * 48;
        f.x += Math.cos(ang) * spd * dt; f.y += Math.sin(ang) * spd * dt;
        if (this.invulnMs <= 0 && Math.hypot(f.x - this.px, f.y - this.py) < f.radius + 17) {
          this.hearts -= 1; this.invulnMs = 1400; this.streak = 1; f.hp = 0;
          this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'CURSED!');
          if (this.hearts <= 0) { this.end(); return; }
        }
      }
    }
    this.foes = this.foes.filter((f) => f.hp > 0);

    for (const v of this.vials) {
      v.ttlMs -= ms;
      if (Math.hypot(v.x - this.px, v.y - this.py) < 34) {
        v.ttlMs = 0;
        if (v.upgrade) this.flameLv = Math.min(3, this.flameLv + 1);
        const pts = 50 * this.streak;
        this.score += pts;
        this.emit('good', Math.round(v.x), Math.round(v.y), pts, v.upgrade ? 'TRIPLE FLAME!' : `OIL +${pts}`);
      }
    }
    this.vials = this.vials.filter((v) => v.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threats = this.foes.filter((f) => f.kind !== 'shrine');
    let ex = 0, ey = 0, danger = 0;
    for (const f of threats) {
      const dx = this.px - f.x, dy = this.py - f.y, d = Math.hypot(dx, dy);
      if (d < 170 && d > 1) { ex += (dx / d) * (170 - d); ey += (dy / d) * (170 - d); danger += 1; }
    }
    if (danger >= 2 && this.stormCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (danger > 0) { const l = Math.max(1, Math.hypot(ex, ey)); return [3, Math.round((ex / l) * 100 + 100), Math.round((ey / l) * 100 + 100)]; }
    if (this.foes.length > 0 && rng() < 0.7) return [1, Math.round(this.foes[0]!.x), Math.round(this.foes[0]!.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { slain: this.slain, shrinesLit: this.shrinesLit, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const DESERT_LANTERN_QUEST = defineTickGame<TickConfigBase, DesertLanternQuestSim>({
  meta: {
    id: 'desert-lantern-quest',
    name: 'Desert Lantern Quest',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 360° Oasis Dune Exorcist: ignite unlit Gold Shrines, banish Djinn Swarms, and unleash Sandstorm Novas.',
    instructions: 'Move across desert dunes with WASD/drag, aim flame bolts at Djinn & Shrines, and press Space for Sandstorm Nova!',
    controls: 'WASD/Arrows or drag to move; cursor aims flame; Space/Shift for Sandstorm.',
    displayOrder: 117,
    width: DESERT_W,
    height: DESERT_H,
    inputBounds: { aMax: 3, xMax: DESERT_W, yMax: DESERT_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    targetScoreByFee: [83450, 88460, 91169, 96850],
    params: {},
  },
  create: (seed, cfg) => new DesertLanternQuestSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
