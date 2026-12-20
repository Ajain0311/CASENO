import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CEL_W = 960;
export const CEL_H = 560;

export class CelestialFortuneSealsSim extends TickSimBase {
  private readonly rng: () => number;
  foes: Array<{ id: number; kind: 'wisp' | 'golem' | 'urn'; x: number; y: number; hp: number; maxHp: number; radius: number; solidified: boolean }> = [];
  bolts: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  relics: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = CEL_W / 2;
  py = CEL_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = CEL_W * 0.72;
  aimY = CEL_H / 2;
  hasAim = false;

  lamps = 3;
  starLv = 1;
  novaCdMs = 0;
  novaFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  slain = 0;
  urnsLit = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:celestial-fortune-seals:astral`);
    this.spawnFoe('wisp');
    this.spawnFoe('urn');
  }

  private spawnFoe(force?: 'wisp' | 'golem' | 'urn'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (force === 'urn' || (!force && this.rng() < 0.22)) {
      this.foes.push({ id: this.nextId++, kind: 'urn', x: 90 + this.rng() * (CEL_W - 180), y: 80 + this.rng() * (CEL_H - 160), hp: 2, maxHp: 2, radius: 20, solidified: false });
      return;
    }
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? CEL_W + 24 : 40 + this.rng() * (CEL_W - 80);
    const y = side === 2 ? -24 : side === 3 ? CEL_H + 24 : 40 + this.rng() * (CEL_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.26 ? 'golem' : 'wisp');
    const hp = kind === 'golem' ? 4 : 2;
    this.foes.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'golem' ? 22 : 16, solidified: false });
  }

  /** a: 0=moveTarget, 1=aim, 2=supernova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x; this.aimY = y; this.hasAim = true;
    } else if (a === 2 && this.novaCdMs <= 0) {
      this.novaCdMs = 4000; this.novaFxMs = 420;
      let hit = 0;
      for (const f of this.foes) {
        if (Math.hypot(f.x - this.px, f.y - this.py) < 225) { f.solidified = true; f.hp -= 3; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 35, 'SUPERNOVA PULSE!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.novaCdMs > 0) this.novaCdMs = Math.max(0, this.novaCdMs - ms);
    if (this.novaFxMs > 0) this.novaFxMs = Math.max(0, this.novaFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(32, Math.min(CEL_W - 32, this.px + this.dirX * 225 * dt));
    this.py = Math.max(32, Math.min(CEL_H - 32, this.py + this.dirY * 225 * dt));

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
      const spread = this.starLv >= 3 ? [-0.14, 0, 0.14] : this.starLv === 2 ? [-0.07, 0.07] : [0];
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
        if (f.kind === 'urn') {
          this.urnsLit += 1;
          this.relics.push({ id: this.nextId++, x: f.x, y: f.y, upgrade: this.starLv < 3, ttlMs: 9500 });
          this.emit('clear', Math.round(f.x), Math.round(f.y), 260, 'ZODIAC SEAL! +260');
          this.score += 260;
        } else {
          this.slain += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (f.kind === 'golem' ? 190 : 100) * this.streak; this.score += pts;
          if (this.rng() < 0.25) this.relics.push({ id: this.nextId++, x: f.x, y: f.y, upgrade: false, ttlMs: 8500 });
          this.emit('score', Math.round(f.x), Math.round(f.y), pts, `+${pts}`);
        }
        continue;
      }
      if (f.kind !== 'urn') {
        const dx = this.px - f.x, dy = this.py - f.y, d = Math.max(1, Math.hypot(dx, dy));
        const spd = (f.kind === 'golem' ? 68 : 104) + diff * 46;
        f.x += (dx / d) * spd * dt; f.y += (dy / d) * spd * dt;
        if (d < f.radius + 17 && this.invulnMs <= 0) {
          this.lamps -= 1; this.invulnMs = 1500; this.streak = 1;
          this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'WISP HIT!');
          if (this.lamps <= 0) { this.end(); return; }
        }
      }
    }
    this.foes = this.foes.filter((f) => f.hp > 0);

    for (const r of this.relics) {
      r.ttlMs -= ms;
      if (r.ttlMs > 0 && Math.hypot(r.x - this.px, r.y - this.py) < 28) {
        r.ttlMs = 0;
        if (r.upgrade && this.starLv < 3) {
          this.starLv += 1;
          this.emit('good', Math.round(r.x), Math.round(r.y), 140, `STARBOLT LV.${this.starLv}!`);
        } else this.emit('good', Math.round(r.x), Math.round(r.y), 140, 'SEAL +140');
        this.score += 140;
      }
    }
    this.relics = this.relics.filter((r) => r.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const close = this.foes.filter((f) => f.kind !== 'urn' && Math.hypot(f.x - this.px, f.y - this.py) < 110);
    if (close.length >= 2 && this.novaCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (this.relics.length > 0) return [0, Math.round(this.relics[0]!.x), Math.round(this.relics[0]!.y)];
    if (this.foes.length > 0 && rng() < 0.72) {
      const target = this.foes[0]!;
      return [1, Math.round(target.x), Math.round(target.y)];
    }
    return [0, Math.round(CEL_W / 2 + (rng() - 0.5) * 320), Math.round(CEL_H / 2 + (rng() - 0.5) * 200)];
  }

  summary(): Record<string, unknown> {
    return { slain: this.slain, urnsLit: this.urnsLit, lampsLeft: this.lamps, bestStreak: this.bestStreak };
  }
}

export const CELESTIAL_FORTUNE_SEALS = defineTickGame<TickConfigBase, CelestialFortuneSealsSim>({
  meta: {
    id: 'celestial-fortune-seals',
    name: 'Celestial Fortune Seals',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 360° Astral Shrine: shine Starlight Cones on Void Wisps, break Zodiac Urns & cast Supernova Pulse!',
    instructions: 'Move with WASD/drag, aim your Starlight Cone over Raiders & Urns, and press Space for Supernova Pulse!',
    controls: 'WASD/Arrows or drag to move; cursor aims beam; Space/Shift for Supernova Pulse.',
    displayOrder: 141,
    width: CEL_W,
    height: CEL_H,
    inputBounds: { aMax: 3, xMax: CEL_W, yMax: CEL_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    scorePercent: 78,
    targetScoreByFee: [87064, 92563, 95193, 98249],
    params: {},
  },
  create: (seed, cfg) => new CelestialFortuneSealsSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
