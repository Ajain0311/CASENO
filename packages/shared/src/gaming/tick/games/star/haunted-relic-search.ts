import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const HAUNTED_W = 960;
export const HAUNTED_H = 560;

export interface SpiritMob {
  id: number;
  kind: 'wisp' | 'poltergeist' | 'casket';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  solidified: boolean;
  flashMs: number;
}

export class HauntedRelicSearchSim extends TickSimBase {
  private readonly rng: () => number;
  spirits: SpiritMob[] = [];
  bolts: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  vials: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = HAUNTED_W / 2;
  py = HAUNTED_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = HAUNTED_W * 0.72;
  aimY = HAUNTED_H / 2;
  hasAim = false;

  hearts = 3;
  lanternLv = 1;
  chimeCdMs = 0;
  chimeFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  exorcised = 0;
  casketsOpened = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:haunted-relic-search:lantern`);
    this.spawnSpirit('wisp');
    this.spawnSpirit('casket');
  }

  private spawnSpirit(force?: SpiritMob['kind']): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (force === 'casket' || (!force && this.rng() < 0.22)) {
      this.spirits.push({
        id: this.nextId++,
        kind: 'casket',
        x: 90 + this.rng() * (HAUNTED_W - 180),
        y: 80 + this.rng() * (HAUNTED_H - 160),
        hp: 2,
        maxHp: 2,
        radius: 20,
        solidified: true,
        flashMs: 0,
      });
      return;
    }
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? HAUNTED_W + 24 : 40 + this.rng() * (HAUNTED_W - 80);
    const y = side === 2 ? -24 : side === 3 ? HAUNTED_H + 24 : 40 + this.rng() * (HAUNTED_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.28 ? 'poltergeist' : 'wisp');
    const hp = kind === 'poltergeist' ? 4 : 2;
    this.spirits.push({
      id: this.nextId++,
      kind,
      x,
      y,
      hp,
      maxHp: hp,
      radius: kind === 'poltergeist' ? 22 : 16,
      solidified: false,
      flashMs: 0,
    });
  }

  /** a: 0=moveTarget, 1=aimCone, 2=bellChimeNova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x;
      this.aimY = y;
      this.hasAim = true;
    } else if (a === 2) {
      if (this.chimeCdMs <= 0) {
        this.chimeCdMs = 2400;
        this.chimeFxMs = 360;
        this.invulnMs = Math.max(this.invulnMs, 420);
        for (const s of this.spirits) {
          if (Math.hypot(s.x - this.px, s.y - this.py) < 220) {
            s.solidified = true;
            s.hp -= 3;
            s.flashMs = 220;
          }
        }
        this.emit('power', Math.round(this.px), Math.round(this.py), 50, 'SILVER BELL CHIME!');
      }
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.chimeCdMs > 0) this.chimeCdMs = Math.max(0, this.chimeCdMs - ms);
    if (this.chimeFxMs > 0) this.chimeFxMs = Math.max(0, this.chimeFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(36, Math.min(HAUNTED_W - 36, this.px + this.dirX * 230 * dt));
    this.py = Math.max(36, Math.min(HAUNTED_H - 36, this.py + this.dirY * 230 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.spirits.length < 20) {
      this.spawnCdMs = Math.max(420, 960 - diff * 460);
      this.spawnSpirit();
    }

    let aimAngle = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    if (!this.hasAim && this.spirits.length > 0) {
      let best = this.spirits[0]!, bestD = Infinity;
      for (const s of this.spirits) {
        const d = Math.hypot(s.x - this.px, s.y - this.py);
        if (d < bestD) { bestD = d; best = s; }
      }
      aimAngle = Math.atan2(best.y - this.py, best.x - this.px);
    }

    // Salt-Lamp solidification cone
    for (const s of this.spirits) {
      if (s.kind === 'casket') continue;
      const d = Math.hypot(s.x - this.px, s.y - this.py);
      const ang = Math.atan2(s.y - this.py, s.x - this.px);
      let da = ang - aimAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      s.solidified = d < 360 && Math.abs(da) < 0.48;
      if (s.flashMs > 0) s.flashMs = Math.max(0, s.flashMs - ms);
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 190;
      const spread = this.lanternLv === 1 ? [0] : this.lanternLv === 2 ? [-0.14, 0.14] : [-0.24, 0, 0.24];
      for (const off of spread) {
        const a = aimAngle + off;
        this.bolts.push({ id: this.nextId++, x: this.px, y: this.py, vx: Math.cos(a) * 530, vy: Math.sin(a) * 530, lifeMs: 900 });
      }
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.lifeMs -= ms;
      for (const s of this.spirits) {
        if (s.hp > 0 && Math.hypot(s.x - b.x, s.y - b.y) <= s.radius + 9) {
          b.lifeMs = 0;
          if (s.solidified) {
            s.hp -= 1;
            s.flashMs = 100;
          }
          break;
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.lifeMs > 0);

    for (const s of this.spirits) {
      if (s.hp <= 0) {
        this.exorcised += 1;
        if (s.kind === 'casket') this.casketsOpened += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (s.kind === 'casket' ? 130 : s.kind === 'poltergeist' ? 95 : 55) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(s.x), Math.round(s.y), pts, s.kind === 'casket' ? `RELIC +${pts}` : `+${pts}`);
        if (this.rng() < 0.35) {
          this.vials.push({ id: this.nextId++, x: s.x, y: s.y, upgrade: this.lanternLv < 3 && this.rng() < 0.3, ttlMs: 5500 });
        }
        continue;
      }
      if (s.kind !== 'casket') {
        const ang = Math.atan2(this.py - s.y, this.px - s.x);
        const baseSpd = s.kind === 'poltergeist' ? 95 : 122;
        const spd = (baseSpd + diff * 48) * (s.solidified ? 0.58 : 1.0);
        s.x += Math.cos(ang) * spd * dt;
        s.y += Math.sin(ang) * spd * dt;
        if (this.invulnMs <= 0 && Math.hypot(s.x - this.px, s.y - this.py) < s.radius + 17) {
          this.hearts -= 1;
          this.invulnMs = 1400;
          this.streak = 1;
          s.hp = 0;
          this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'CURSED!');
          if (this.hearts <= 0) { this.end(); return; }
        }
      }
    }
    this.spirits = this.spirits.filter((s) => s.hp > 0);

    for (const v of this.vials) {
      v.ttlMs -= ms;
      if (Math.hypot(v.x - this.px, v.y - this.py) < 34) {
        v.ttlMs = 0;
        if (v.upgrade) this.lanternLv = Math.min(3, this.lanternLv + 1);
        const pts = 45 * this.streak;
        this.score += pts;
        this.emit('good', Math.round(v.x), Math.round(v.y), pts, v.upgrade ? 'SALT SPREAD UP!' : `VIAL +${pts}`);
      }
    }
    this.vials = this.vials.filter((v) => v.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threats = this.spirits.filter((s) => s.kind !== 'casket');
    let escapeX = 0, escapeY = 0, danger = 0;
    for (const s of threats) {
      const dx = this.px - s.x, dy = this.py - s.y, d = Math.hypot(dx, dy);
      if (d < 175 && d > 1) {
        escapeX += (dx / d) * (175 - d);
        escapeY += (dy / d) * (175 - d);
        danger += 1;
      }
    }
    if (danger >= 2 && this.chimeCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (danger > 0) {
      const len = Math.max(1, Math.hypot(escapeX, escapeY));
      return [3, Math.round((escapeX / len) * 100 + 100), Math.round((escapeY / len) * 100 + 100)];
    }
    if (this.spirits.length > 0 && rng() < 0.7) {
      const near = this.spirits[0]!;
      return [1, Math.round(near.x), Math.round(near.y)];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { exorcised: this.exorcised, casketsOpened: this.casketsOpened, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const HAUNTED_RELIC_SEARCH = defineTickGame<TickConfigBase, HauntedRelicSearchSim>({
  meta: {
    id: 'haunted-relic-search',
    name: 'Haunted Relic Search',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: '360° Spectral Lantern Exorcist: sweep your Salt-Lamp cone to solidify phasing ghosts, crack Sealed Caskets, and ring Silver Bells.',
    instructions: 'Move with WASD/Arrows or drag, aim your Salt-Lamp Cone to solidify spirits so bolts shatter them, and press Space for Silver Bell Nova!',
    controls: 'WASD/Arrows or pointer drag to move; aim beam with cursor; Space/Shift for Silver Bell.',
    displayOrder: 174,
    width: HAUNTED_W,
    height: HAUNTED_H,
    inputBounds: { aMax: 3, xMax: HAUNTED_W, yMax: HAUNTED_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    targetScoreByFee: [75250, 80545, 84004, 88730],
    params: {},
  },
  create: (seed, cfg) => new HauntedRelicSearchSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
