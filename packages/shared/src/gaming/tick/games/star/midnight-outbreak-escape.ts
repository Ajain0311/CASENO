import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const OUTBREAK_W = 960;
export const OUTBREAK_H = 560;

export interface ZombieMob {
  id: number;
  kind: 'walker' | 'runner' | 'brute';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  flashMs: number;
}

export interface SilverShot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
}

export class MidnightOutbreakEscapeSim extends TickSimBase {
  private readonly rng: () => number;
  mobs: ZombieMob[] = [];
  shots: SilverShot[] = [];
  kits: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = OUTBREAK_W / 2;
  py = OUTBREAK_H / 2;
  pvx = 0;
  pvy = 0;
  dirX = 0;
  dirY = 0;
  aimX = OUTBREAK_W * 0.75;
  aimY = OUTBREAK_H / 2;
  hasAim = false;

  hearts = 3;
  weaponLv = 1;
  flashCdMs = 0;
  flashFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  kills = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:midnight-outbreak:arena`);
    this.spawnMob('walker');
    this.spawnMob('walker');
  }

  private spawnMob(force?: ZombieMob['kind']): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? OUTBREAK_W + 24 : 40 + this.rng() * (OUTBREAK_W - 80);
    const y = side === 2 ? -24 : side === 3 ? OUTBREAK_H + 24 : 40 + this.rng() * (OUTBREAK_H - 80);
    const kind = force ?? (diff > 0.35 && this.rng() < 0.2 ? 'brute' : this.rng() < 0.45 ? 'runner' : 'walker');
    const hp = kind === 'brute' ? 5 : kind === 'runner' ? 1 : 2;
    const radius = kind === 'brute' ? 24 : kind === 'runner' ? 14 : 18;
    this.mobs.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius, flashMs: 0 });
  }

  /** a: 0=moveTarget, 1=aimBeam, 2=uvFlashbang, 3=moveVec */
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
      if (this.flashCdMs <= 0) {
        this.flashCdMs = 2400;
        this.flashFxMs = 340;
        this.invulnMs = Math.max(this.invulnMs, 420);
        for (const m of this.mobs) {
          if (Math.hypot(m.x - this.px, m.y - this.py) < 210) {
            m.hp -= 3;
            m.flashMs = 220;
          }
        }
        this.emit('power', Math.round(this.px), Math.round(this.py), 40, 'UV FLASHBANG!');
      }
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  private damagePlayer(): void {
    if (this.invulnMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'BITTEN!');
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.flashCdMs > 0) this.flashCdMs = Math.max(0, this.flashCdMs - ms);
    if (this.flashFxMs > 0) this.flashFxMs = Math.max(0, this.flashFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const spd = 235;
    this.pvx += (this.dirX * spd - this.pvx) * Math.min(1, dt * 11);
    this.pvy += (this.dirY * spd - this.pvy) * Math.min(1, dt * 11);
    this.px = Math.max(28, Math.min(OUTBREAK_W - 28, this.px + this.pvx * dt));
    this.py = Math.max(28, Math.min(OUTBREAK_H - 28, this.py + this.pvy * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.mobs.length < 24) {
      this.spawnCdMs = Math.max(360, 920 - diff * 500);
      this.spawnMob();
    }

    let aimAngle = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    if (!this.hasAim && this.mobs.length > 0) {
      let best = this.mobs[0]!;
      let bestD = Infinity;
      for (const m of this.mobs) {
        const d = Math.hypot(m.x - this.px, m.y - this.py);
        if (d < bestD) { bestD = d; best = m; }
      }
      aimAngle = Math.atan2(best.y - this.py, best.x - this.px);
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 210;
      const spread = this.weaponLv === 1 ? [0] : this.weaponLv === 2 ? [-0.12, 0.12] : [-0.22, 0, 0.22];
      for (const off of spread) {
        const a = aimAngle + off;
        this.shots.push({
          id: this.nextId++,
          x: this.px + Math.cos(a) * 18,
          y: this.py + Math.sin(a) * 18,
          vx: Math.cos(a) * 600,
          vy: Math.sin(a) * 600,
          lifeMs: 1200,
        });
      }
    }

    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.lifeMs -= ms;
    }

    for (const m of this.mobs) {
      if (m.flashMs > 0) m.flashMs = Math.max(0, m.flashMs - ms);
      const dx = this.px - m.x, dy = this.py - m.y, d = Math.max(1, Math.hypot(dx, dy));
      const mSpd = m.kind === 'runner' ? 165 + diff * 50 : m.kind === 'brute' ? 88 + diff * 25 : 112 + diff * 35;
      m.x += (dx / d) * mSpd * dt;
      m.y += (dy / d) * mSpd * dt;

      for (const s of this.shots) {
        if (s.lifeMs <= 0) continue;
        if (Math.hypot(s.x - m.x, s.y - m.y) < m.radius + 9) {
          s.lifeMs = 0;
          const beamAngle = Math.atan2(m.y - this.py, m.x - this.px);
          const angDiff = Math.abs(Math.atan2(Math.sin(beamAngle - aimAngle), Math.cos(beamAngle - aimAngle)));
          m.hp -= angDiff < 0.45 ? 2 : 1; // Flashlight cone bonus damage!
          m.flashMs = 100;
          if (m.hp <= 0) break;
        }
      }

      if (m.hp <= 0) {
        this.kills += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (m.kind === 'brute' ? 110 : 40) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(m.x), Math.round(m.y), pts, `+${pts}`);
        if (this.rng() < 0.25) {
          this.kits.push({ id: this.nextId++, x: m.x, y: m.y, upgrade: this.kills % 6 === 0, ttlMs: 8000 });
        }
        continue;
      }

      if (Math.hypot(m.x - this.px, m.y - this.py) < m.radius + 17) {
        this.damagePlayer();
      }
    }

    for (const k of this.kits) {
      k.ttlMs -= ms;
      if (Math.hypot(k.x - this.px, k.y - this.py) < 30) {
        k.ttlMs = 0;
        if (k.upgrade) {
          this.weaponLv = Math.min(3, this.weaponLv + 1);
          this.score += 120;
          this.emit('power', Math.round(k.x), Math.round(k.y), 120, `SILVER LV${this.weaponLv}!`);
        } else {
          this.score += 45 * this.streak;
        }
      }
    }

    this.mobs = this.mobs.filter((m) => m.hp > 0);
    this.shots = this.shots.filter((s) => s.lifeMs > 0 && s.x > -20 && s.x < OUTBREAK_W + 20 && s.y > -20 && s.y < OUTBREAK_H + 20);
    this.kits = this.kits.filter((k) => k.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let rx = OUTBREAK_W / 2 - this.px, ry = OUTBREAK_H / 2 - this.py;
    let close = 0;
    for (const m of this.mobs) {
      const d = Math.hypot(m.x - this.px, m.y - this.py);
      if (d < 150 && d > 1) {
        close += 1;
        rx += ((this.px - m.x) / d) * 180;
        ry += ((this.py - m.y) / d) * 180;
      }
    }
    if (close >= 3 && this.flashCdMs <= 0 && rng() > 0.35) return [2, Math.round(this.px), Math.round(this.py)];
    if (rng() < 0.08) { rx += (rng() - 0.5) * 120; ry += (rng() - 0.5) * 120; }
    const len = Math.max(1, Math.hypot(rx, ry));
    return [3, Math.round((rx / len) * 100 + 100), Math.round((ry / len) * 100 + 100)];
  }

  summary(): Record<string, unknown> {
    return { kills: this.kills, weaponLv: this.weaponLv, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const MIDNIGHT_OUTBREAK_ESCAPE = defineTickGame<TickConfigBase, MidnightOutbreakEscapeSim>({
  meta: {
    id: 'midnight-outbreak-escape',
    name: 'Midnight Outbreak Escape',
    category: 'shooting',
    engineVersion: '1.0.0',
    description: '360° flashlight zombie survival shooter: illuminate threats for bonus crit damage, upgrade silver firearms, and pop UV Flashbangs.',
    instructions: 'Move in 360° and sweep your flashlight over incoming zombies for double damage! Grab upgrades and hit Space for UV Flashbangs.',
    controls: 'WASD / Arrows or drag to run; mouse aims flashlight; Space/Shift for UV Flashbang.',
    displayOrder: 164,
    width: OUTBREAK_W,
    height: OUTBREAK_H,
    inputBounds: { aMax: 3, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [80360, 81380, 82856, 84500],
    params: {},
  },
  create: (seed, cfg) => new MidnightOutbreakEscapeSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
