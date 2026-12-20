import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const NC_W = 960;
export const NC_H = 560;

export class NightCitadelMazeSim extends TickSimBase {
  private readonly rng: () => number;
  wraiths: Array<{ id: number; kind: 'wraith' | 'sentinel' | 'brazier'; x: number; y: number; hp: number; maxHp: number; radius: number; solidified: boolean }> = [];
  bolts: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  vials: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = NC_W / 2;
  py = NC_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = NC_W * 0.72;
  aimY = NC_H / 2;
  hasAim = false;

  hearts = 3;
  lanternLv = 1;
  wardCdMs = 0;
  wardFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  banished = 0;
  braziersLit = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:night-citadel:exorcist`);
    this.spawnMob('wraith');
    this.spawnMob('brazier');
  }

  private spawnMob(force?: 'wraith' | 'sentinel' | 'brazier'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (force === 'brazier' || (!force && this.rng() < 0.22)) {
      this.wraiths.push({ id: this.nextId++, kind: 'brazier', x: 90 + this.rng() * (NC_W - 180), y: 80 + this.rng() * (NC_H - 160), hp: 2, maxHp: 2, radius: 20, solidified: false });
      return;
    }
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? NC_W + 24 : 40 + this.rng() * (NC_W - 80);
    const y = side === 2 ? -24 : side === 3 ? NC_H + 24 : 40 + this.rng() * (NC_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.26 ? 'sentinel' : 'wraith');
    const hp = kind === 'sentinel' ? 4 : 2;
    this.wraiths.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'sentinel' ? 22 : 16, solidified: false });
  }

  /** a: 0=moveTarget, 1=aim, 2=wardNova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x; this.aimY = y; this.hasAim = true;
    } else if (a === 2 && this.wardCdMs <= 0) {
      this.wardCdMs = 4000; this.wardFxMs = 420;
      let hit = 0;
      for (const w of this.wraiths) {
        if (Math.hypot(w.x - this.px, w.y - this.py) < 225) { w.solidified = true; w.hp -= 3; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 90 + hit * 35, 'SILVER WARD NOVA!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.wardCdMs > 0) this.wardCdMs = Math.max(0, this.wardCdMs - ms);
    if (this.wardFxMs > 0) this.wardFxMs = Math.max(0, this.wardFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(32, Math.min(NC_W - 32, this.px + this.dirX * 225 * dt));
    this.py = Math.max(32, Math.min(NC_H - 32, this.py + this.dirY * 225 * dt));

    if (!this.hasAim && this.wraiths.length > 0) {
      let best = this.wraiths[0]!, bd = 1e9;
      for (const w of this.wraiths) {
        const d = Math.hypot(w.x - this.px, w.y - this.py);
        if (d < bd) { bd = d; best = w; }
      }
      this.aimX = best.x; this.aimY = best.y;
    }

    const aimAng = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    for (const w of this.wraiths) {
      const ang = Math.atan2(w.y - this.py, w.x - this.px);
      let da = ang - aimAng;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      w.solidified = Math.hypot(w.x - this.px, w.y - this.py) < 380 && Math.abs(da) < 0.56;
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 230;
      const spread = this.lanternLv >= 3 ? [-0.14, 0, 0.14] : this.lanternLv === 2 ? [-0.07, 0.07] : [0];
      for (const off of spread) {
        this.bolts.push({ id: this.nextId++, x: this.px, y: this.py, vx: Math.cos(aimAng + off) * 560, vy: Math.sin(aimAng + off) * 560, lifeMs: 920 });
      }
    }

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.wraiths.length < 18) {
      this.spawnCdMs = Math.max(460, 1080 - diff * 540);
      this.spawnMob();
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.lifeMs -= ms;
      for (const w of this.wraiths) {
        if (w.hp <= 0) continue;
        if (Math.hypot(b.x - w.x, b.y - w.y) < w.radius + 9) {
          w.hp -= w.solidified ? 2 : 1; b.lifeMs = 0; break;
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.lifeMs > 0);

    for (const w of this.wraiths) {
      if (w.hp <= 0) {
        if (w.kind === 'brazier') {
          this.braziersLit += 1;
          this.vials.push({ id: this.nextId++, x: w.x, y: w.y, upgrade: this.lanternLv < 3, ttlMs: 9500 });
          this.emit('clear', Math.round(w.x), Math.round(w.y), 260, 'BRAZIER LIT! +260');
          this.score += 260;
        } else {
          this.banished += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (w.kind === 'sentinel' ? 190 : 100) * this.streak; this.score += pts;
          if (this.rng() < 0.25) this.vials.push({ id: this.nextId++, x: w.x, y: w.y, upgrade: false, ttlMs: 8500 });
          this.emit('score', Math.round(w.x), Math.round(w.y), pts, `+${pts}`);
        }
        continue;
      }
      if (w.kind !== 'brazier') {
        const dx = this.px - w.x, dy = this.py - w.y, d = Math.max(1, Math.hypot(dx, dy));
        const spd = (w.kind === 'sentinel' ? 68 : 104) + diff * 46;
        w.x += (dx / d) * spd * dt; w.y += (dy / d) * spd * dt;
        if (d < w.radius + 17 && this.invulnMs <= 0) {
          this.hearts -= 1; this.invulnMs = 1500; this.streak = 1;
          this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'CURSED HIT!');
          if (this.hearts <= 0) { this.end(); return; }
        }
      }
    }
    this.wraiths = this.wraiths.filter((w) => w.hp > 0);

    for (const v of this.vials) {
      v.ttlMs -= ms;
      if (v.ttlMs > 0 && Math.hypot(v.x - this.px, v.y - this.py) < 28) {
        v.ttlMs = 0;
        if (v.upgrade && this.lanternLv < 3) {
          this.lanternLv += 1;
          this.emit('good', Math.round(v.x), Math.round(v.y), 140, `LANTERN LV.${this.lanternLv}!`);
        } else this.emit('good', Math.round(v.x), Math.round(v.y), 140, 'AETHER +140');
        this.score += 140;
      }
    }
    this.vials = this.vials.filter((v) => v.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const close = this.wraiths.filter((w) => w.kind !== 'brazier' && Math.hypot(w.x - this.px, w.y - this.py) < 110);
    if (close.length >= 2 && this.wardCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (this.vials.length > 0) return [0, Math.round(this.vials[0]!.x), Math.round(this.vials[0]!.y)];
    if (this.wraiths.length > 0 && rng() < 0.72) {
      const target = this.wraiths[0]!;
      return [1, Math.round(target.x), Math.round(target.y)];
    }
    return [0, Math.round(NC_W / 2 + (rng() - 0.5) * 320), Math.round(NC_H / 2 + (rng() - 0.5) * 200)];
  }

  summary(): Record<string, unknown> {
    return { banished: this.banished, braziersLit: this.braziersLit, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const NIGHT_CITADEL_MAZE = defineTickGame<TickConfigBase, NightCitadelMazeSim>({
  meta: {
    id: 'night-citadel-maze',
    name: 'Night Citadel Maze',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 360° Citadel Phantom Warden: sweep violet torchlight to solidify Wraiths, light Braziers & blast Silver Ward Novas.',
    instructions: 'Move with WASD/drag, aim your violet Torchlight Cone over phantoms & Braziers, and press Space for Silver Ward Nova!',
    controls: 'WASD/Arrows or drag to move; cursor aims torchlight; Space/Shift for Silver Ward Nova.',
    displayOrder: 196,
    width: NC_W,
    height: NC_H,
    inputBounds: { aMax: 3, xMax: NC_W, yMax: NC_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    scorePercent: 79,
    targetScoreByFee: [88875, 90818, 93914, 98110],
    params: {},
  },
  create: (seed, cfg) => new NightCitadelMazeSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
