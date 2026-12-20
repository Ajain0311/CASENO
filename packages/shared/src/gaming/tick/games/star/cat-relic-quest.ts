import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CAT_W = 960;
export const CAT_H = 560;

export class CatRelicQuestSim extends TickSimBase {
  private readonly rng: () => number;
  foes: Array<{ id: number; kind: 'scarab' | 'anubis' | 'shrine'; x: number; y: number; hp: number; maxHp: number; radius: number; solidified: boolean }> = [];
  bolts: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  relics: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = CAT_W / 2;
  py = CAT_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = CAT_W * 0.72;
  aimY = CAT_H / 2;
  hasAim = false;

  lives = 3;
  moonLv = 1;
  clawCdMs = 0;
  clawFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  slain = 0;
  shrinesLit = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:cat-relic-quest:bastet`);
    this.spawnFoe('scarab');
    this.spawnFoe('shrine');
  }

  private spawnFoe(force?: 'scarab' | 'anubis' | 'shrine'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (force === 'shrine' || (!force && this.rng() < 0.22)) {
      this.foes.push({ id: this.nextId++, kind: 'shrine', x: 90 + this.rng() * (CAT_W - 180), y: 80 + this.rng() * (CAT_H - 160), hp: 2, maxHp: 2, radius: 20, solidified: false });
      return;
    }
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? CAT_W + 24 : 40 + this.rng() * (CAT_W - 80);
    const y = side === 2 ? -24 : side === 3 ? CAT_H + 24 : 40 + this.rng() * (CAT_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.26 ? 'anubis' : 'scarab');
    const hp = kind === 'anubis' ? 4 : 2;
    this.foes.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'anubis' ? 22 : 16, solidified: false });
  }

  /** a: 0=moveTarget, 1=aim, 2=clawNova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x; this.aimY = y; this.hasAim = true;
    } else if (a === 2 && this.clawCdMs <= 0) {
      this.clawCdMs = 4000; this.clawFxMs = 420;
      let hit = 0;
      for (const f of this.foes) {
        if (Math.hypot(f.x - this.px, f.y - this.py) < 225) { f.solidified = true; f.hp -= 3; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 35, 'BASTET CLAW NOVA!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.clawCdMs > 0) this.clawCdMs = Math.max(0, this.clawCdMs - ms);
    if (this.clawFxMs > 0) this.clawFxMs = Math.max(0, this.clawFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(32, Math.min(CAT_W - 32, this.px + this.dirX * 225 * dt));
    this.py = Math.max(32, Math.min(CAT_H - 32, this.py + this.dirY * 225 * dt));

    if (!this.hasAim && this.foes.length > 0) {
      let best = this.foes[0]!, bd = 1e9;
      for (const f of this.foes) {
        const d = Math.hypot(f.x - this.px, f.y - this.py);
        if (d < bd) { bd = d; best = f; }
      }
      this.aimX = best.x; this.aimY = best.y;
    }

    const aimAng = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    for (const f of this.foes) {
      const ang = Math.atan2(f.y - this.py, f.x - this.px);
      let da = ang - aimAng;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      f.solidified = Math.hypot(f.x - this.px, f.y - this.py) < 380 && Math.abs(da) < 0.56;
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 230;
      const spread = this.moonLv >= 3 ? [-0.14, 0, 0.14] : this.moonLv === 2 ? [-0.07, 0.07] : [0];
      for (const off of spread) {
        this.bolts.push({ id: this.nextId++, x: this.px, y: this.py, vx: Math.cos(aimAng + off) * 560, vy: Math.sin(aimAng + off) * 560, lifeMs: 920 });
      }
    }

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.foes.length < 18) {
      this.spawnCdMs = Math.max(460, 1080 - diff * 540);
      this.spawnFoe();
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.lifeMs -= ms;
      for (const f of this.foes) {
        if (f.hp <= 0) continue;
        if (Math.hypot(b.x - f.x, b.y - f.y) < f.radius + 9) { f.hp -= f.solidified ? 2 : 1; b.lifeMs = 0; break; }
      }
    }
    this.bolts = this.bolts.filter((b) => b.lifeMs > 0);

    for (const f of this.foes) {
      if (f.hp <= 0) {
        if (f.kind === 'shrine') {
          this.shrinesLit += 1;
          this.relics.push({ id: this.nextId++, x: f.x, y: f.y, upgrade: this.moonLv < 3, ttlMs: 9500 });
          this.emit('clear', Math.round(f.x), Math.round(f.y), 260, 'SPHINX SHRINE +260');
          this.score += 260;
        } else {
          this.slain += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (f.kind === 'anubis' ? 190 : 100) * this.streak; this.score += pts;
          if (this.rng() < 0.25) this.relics.push({ id: this.nextId++, x: f.x, y: f.y, upgrade: false, ttlMs: 8500 });
          this.emit('score', Math.round(f.x), Math.round(f.y), pts, `+${pts}`);
        }
        continue;
      }
      if (f.kind !== 'shrine') {
        const dx = this.px - f.x, dy = this.py - f.y, d = Math.max(1, Math.hypot(dx, dy));
        const spd = (f.kind === 'anubis' ? 68 : 104) + diff * 46;
        f.x += (dx / d) * spd * dt; f.y += (dy / d) * spd * dt;
        if (d < f.radius + 17 && this.invulnMs <= 0) {
          this.lives -= 1; this.invulnMs = 1500; this.streak = 1;
          this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'SCARAB STRIKE!');
          if (this.lives <= 0) { this.end(); return; }
        }
      }
    }
    this.foes = this.foes.filter((f) => f.hp > 0);

    for (const r of this.relics) {
      r.ttlMs -= ms;
      if (r.ttlMs > 0 && Math.hypot(r.x - this.px, r.y - this.py) < 28) {
        r.ttlMs = 0;
        if (r.upgrade && this.moonLv < 3) {
          this.moonLv += 1;
          this.emit('good', Math.round(r.x), Math.round(r.y), 140, `MOONBOLT LV.${this.moonLv}!`);
        } else this.emit('good', Math.round(r.x), Math.round(r.y), 140, 'RELIC +140');
        this.score += 140;
      }
    }
    this.relics = this.relics.filter((r) => r.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const close = this.foes.filter((f) => f.kind !== 'shrine' && Math.hypot(f.x - this.px, f.y - this.py) < 110);
    if (close.length >= 2 && this.clawCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (this.relics.length > 0) return [0, Math.round(this.relics[0]!.x), Math.round(this.relics[0]!.y)];
    if (this.foes.length > 0 && rng() < 0.72) {
      const target = this.foes[0]!;
      return [1, Math.round(target.x), Math.round(target.y)];
    }
    return [0, Math.round(CAT_W / 2 + (rng() - 0.5) * 320), Math.round(CAT_H / 2 + (rng() - 0.5) * 200)];
  }

  summary(): Record<string, unknown> {
    return { slain: this.slain, shrinesLit: this.shrinesLit, livesLeft: this.lives, bestStreak: this.bestStreak };
  }
}

export const CAT_RELIC_QUEST = defineTickGame<TickConfigBase, CatRelicQuestSim>({
  meta: {
    id: 'cat-relic-quest',
    name: 'Cat Relic Quest',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 360° Bastet Moonblade Defender: reveal Shadow Scarabs in Moonbeams, light Sphinx Shrines & fire Bastet Claw Novas.',
    instructions: 'Move with WASD/drag, shine Moonbeams over Shadow Scarabs & Shrines, and press Space for Bastet Claw Nova!',
    controls: 'WASD/Arrows or drag to move; cursor aims moonbeam; Space/Shift for Bastet Claw Nova.',
    displayOrder: 112,
    width: CAT_W,
    height: CAT_H,
    inputBounds: { aMax: 3, xMax: CAT_W, yMax: CAT_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    scorePercent: 79,
    targetScoreByFee: [88448, 91853, 93972, 98450],
    params: {},
  },
  create: (seed, cfg) => new CatRelicQuestSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
