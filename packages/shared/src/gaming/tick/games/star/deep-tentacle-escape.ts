import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TENTACLE_W = 960;
export const TENTACLE_H = 560;

export interface KrakenArm {
  id: number;
  side: 'left' | 'right' | 'top' | 'bottom';
  anchorPos: number;
  reach: number; // 0..220
  phaseMs: number;
  telegraphMs: number;
  hp: number;
  maxHp: number;
}

export interface OceanPrey {
  id: number;
  kind: 'eel' | 'jelly' | 'mine';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  radius: number;
}

export interface InkShot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
}

export class DeepTentacleEscapeSim extends TickSimBase {
  private readonly rng: () => number;
  arms: KrakenArm[] = [];
  prey: OceanPrey[] = [];
  shots: InkShot[] = [];
  pearls: Array<{ id: number; x: number; y: number; ttlMs: number; upgrade: boolean }> = [];
  nextId = 1;

  squidX = TENTACLE_W / 2;
  squidY = TENTACLE_H / 2;
  squidVx = 0;
  squidVy = 0;
  moveDirX = 0;
  moveDirY = 0;
  aimX = TENTACLE_W * 0.7;
  aimY = TENTACLE_H / 2;
  hasAim = false;

  hearts = 3;
  maxHearts = 3;
  cannonLv = 1;
  dashMs = 0;
  dashCooldownMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 700;
  armCdMs = 2600;

  severed = 0;
  eelsZapped = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:deep-tentacle-escape:arena`);
    this.spawnPrey('eel');
    this.spawnPrey('eel');
    this.spawnArm();
  }

  private spawnPrey(force?: 'eel' | 'jelly' | 'mine'): void {
    const r = this.rng();
    const kind = force ?? (r < 0.55 ? 'eel' : r < 0.85 ? 'jelly' : 'mine');
    const fromLeft = this.rng() > 0.5;
    const x = fromLeft ? -26 : TENTACLE_W + 26;
    const y = 60 + this.rng() * (TENTACLE_H - 120);
    const spd = kind === 'eel' ? 145 : kind === 'jelly' ? 85 : 55;
    this.prey.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: (fromLeft ? 1 : -1) * spd,
      vy: (this.rng() - 0.5) * 40,
      hp: kind === 'mine' ? 3 : kind === 'jelly' ? 2 : 1,
      radius: kind === 'mine' ? 20 : kind === 'jelly' ? 19 : 15,
    });
  }

  private spawnArm(): void {
    const sides: Array<'left' | 'right' | 'top' | 'bottom'> = ['left', 'right', 'top', 'bottom'];
    const side = sides[Math.floor(this.rng() * sides.length)]!;
    const anchorPos =
      side === 'left' || side === 'right'
        ? 100 + this.rng() * (TENTACLE_H - 200)
        : 140 + this.rng() * (TENTACLE_W - 280);
    this.arms.push({
      id: this.nextId++,
      side,
      anchorPos,
      reach: 45,
      phaseMs: 0,
      telegraphMs: 900,
      hp: 4,
      maxHp: 4,
    });
  }

  getArmTip(arm: KrakenArm): { x: number; y: number } {
    if (arm.side === 'left') return { x: arm.reach, y: arm.anchorPos };
    if (arm.side === 'right') return { x: TENTACLE_W - arm.reach, y: arm.anchorPos };
    if (arm.side === 'top') return { x: arm.anchorPos, y: arm.reach };
    return { x: arm.anchorPos, y: TENTACLE_H - arm.reach };
  }

  /**
   * a: 0=swimTarget(x,y), 1=aim(x,y), 2=inkDash, 3=moveVec(x:0..200,y:0..200)
   */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.squidX;
      const dy = y - this.squidY;
      const d = Math.hypot(dx, dy);
      this.moveDirX = d > 10 ? dx / d : 0;
      this.moveDirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x;
      this.aimY = y;
      this.hasAim = true;
    } else if (a === 2) {
      if (this.dashCooldownMs <= 0) {
        this.dashMs = 300;
        this.dashCooldownMs = 1500;
        this.invulnMs = Math.max(this.invulnMs, 400);
        this.emit('power', Math.round(this.squidX), Math.round(this.squidY), 25, 'INK CLOUD!');
      }
    } else if (a === 3) {
      this.moveDirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.moveDirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  private hurtSquid(label: string): void {
    if (this.invulnMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.cannonLv = Math.max(1, this.cannonLv - 1);
    this.emit('bad', Math.round(this.squidX), Math.round(this.squidY), 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.dashMs > 0) this.dashMs = Math.max(0, this.dashMs - ms);
    if (this.dashCooldownMs > 0) this.dashCooldownMs = Math.max(0, this.dashCooldownMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const spd = this.dashMs > 0 ? 510 : 250;
    this.squidVx += (this.moveDirX * spd - this.squidVx) * Math.min(1, dt * 10);
    this.squidVy += (this.moveDirY * spd - this.squidVy) * Math.min(1, dt * 10);
    this.squidX = Math.max(30, Math.min(TENTACLE_W - 30, this.squidX + this.squidVx * dt));
    this.squidY = Math.max(30, Math.min(TENTACLE_H - 30, this.squidY + this.squidVy * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.prey.length < 16) {
      this.spawnCdMs = Math.max(420, 1050 - diff * 500);
      this.spawnPrey();
    }

    this.armCdMs -= ms;
    if (this.armCdMs <= 0 && this.arms.length < 4 + Math.floor(diff * 2)) {
      this.armCdMs = Math.max(1400, 2600 - diff * 1000);
      this.spawnArm();
    }

    // Fire ink torpedoes toward cursor or nearest arm/prey
    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 200;
      let tx = this.aimX;
      let ty = this.aimY;
      if (!this.hasAim) {
        let bestD = Infinity;
        for (const a of this.arms) {
          const tip = this.getArmTip(a);
          const d = Math.hypot(tip.x - this.squidX, tip.y - this.squidY);
          if (d < bestD) { bestD = d; tx = tip.x; ty = tip.y; }
        }
        for (const p of this.prey) {
          const d = Math.hypot(p.x - this.squidX, p.y - this.squidY);
          if (d < bestD) { bestD = d; tx = p.x; ty = p.y; }
        }
      }
      const baseAngle = Math.atan2(ty - this.squidY, tx - this.squidX);
      const spread = this.cannonLv === 1 ? [0] : this.cannonLv === 2 ? [-0.12, 0.12] : [-0.22, 0, 0.22];
      for (const off of spread) {
        const a = baseAngle + off;
        this.shots.push({
          id: this.nextId++,
          x: this.squidX + Math.cos(a) * 18,
          y: this.squidY + Math.sin(a) * 18,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          lifeMs: 1400,
        });
      }
    }

    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.lifeMs -= ms;
    }

    // Update Kraken Arms
    for (const arm of this.arms) {
      if (arm.telegraphMs > 0) {
        arm.telegraphMs = Math.max(0, arm.telegraphMs - ms);
      } else {
        arm.phaseMs += ms;
        const maxReach = 225 + diff * 45;
        if (arm.phaseMs < 1400) {
          arm.reach = Math.min(maxReach, arm.reach + dt * 260);
        } else {
          arm.reach = Math.max(-20, arm.reach - dt * 140);
        }
      }

      const tip = this.getArmTip(arm);
      for (const s of this.shots) {
        if (s.lifeMs <= 0) continue;
        if (Math.hypot(s.x - tip.x, s.y - tip.y) < 34) {
          s.lifeMs = 0;
          arm.hp -= 1;
          if (arm.hp <= 0) break;
        }
      }
      if (arm.hp <= 0) {
        this.severed += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = 160 * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(tip.x), Math.round(tip.y), pts, `SEVERED +${pts}`);
        this.pearls.push({ id: this.nextId++, x: tip.x, y: tip.y, ttlMs: 8000, upgrade: this.severed % 2 === 1 });
        continue;
      }

      if (Math.hypot(tip.x - this.squidX, tip.y - this.squidY) < 32) {
        this.hurtSquid('TENTACLE GRAB!');
      }
    }

    // Prey update
    for (const p of this.prey) {
      if (p.kind === 'eel') {
        const dx = this.squidX - p.x;
        const dy = this.squidY - p.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        p.vx += ((dx / d) * 165 - p.vx) * dt * 2.5;
        p.vy += ((dy / d) * 165 - p.vy) * dt * 2.5;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      for (const s of this.shots) {
        if (s.lifeMs <= 0) continue;
        if (Math.hypot(s.x - p.x, s.y - p.y) < p.radius + 9) {
          s.lifeMs = 0;
          p.hp -= 1;
          if (p.hp <= 0) break;
        }
      }

      if (p.hp <= 0) {
        this.eelsZapped += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (p.kind === 'mine' ? 90 : 45) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(p.x), Math.round(p.y), pts, `+${pts}`);
        if (this.rng() < 0.35) {
          this.pearls.push({ id: this.nextId++, x: p.x, y: p.y, ttlMs: 7500, upgrade: false });
        }
        continue;
      }

      if (Math.hypot(p.x - this.squidX, p.y - this.squidY) < p.radius + 17) {
        p.hp = 0;
        this.hurtSquid('SHOCKED!');
      }
    }

    for (const pl of this.pearls) {
      pl.ttlMs -= ms;
      const dx = this.squidX - pl.x;
      const dy = this.squidY - pl.y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 1) {
        pl.x += (dx / d) * 240 * dt;
        pl.y += (dy / d) * 240 * dt;
      }
      if (d < 28) {
        pl.ttlMs = 0;
        if (pl.upgrade) {
          this.cannonLv = Math.min(3, this.cannonLv + 1);
          this.score += 110;
          this.emit('power', Math.round(pl.x), Math.round(pl.y), 110, `BIO-CANNON LV${this.cannonLv}`);
        } else {
          this.score += 35 * this.streak;
          this.emit('good', Math.round(pl.x), Math.round(pl.y), 35, `+${35 * this.streak}`);
        }
      }
    }

    this.arms = this.arms.filter((a) => a.hp > 0 && a.reach >= -10);
    this.prey = this.prey.filter((p) => p.hp > 0 && p.x > -70 && p.x < TENTACLE_W + 70 && p.y > -70 && p.y < TENTACLE_H + 70);
    this.shots = this.shots.filter((s) => s.lifeMs > 0 && s.x > -20 && s.x < TENTACLE_W + 20 && s.y > -20 && s.y < TENTACLE_H + 20);
    this.pearls = this.pearls.filter((pl) => pl.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let rx = TENTACLE_W / 2 - this.squidX;
    let ry = TENTACLE_H / 2 - this.squidY;
    for (const a of this.arms) {
      const tip = this.getArmTip(a);
      const d = Math.hypot(tip.x - this.squidX, tip.y - this.squidY);
      if (d < 160 && d > 1) {
        rx += ((this.squidX - tip.x) / d) * 180;
        ry += ((this.squidY - tip.y) / d) * 180;
      }
    }
    for (const p of this.prey) {
      const d = Math.hypot(p.x - this.squidX, p.y - this.squidY);
      if (d < 130 && d > 1) {
        rx += ((this.squidX - p.x) / d) * 140;
        ry += ((this.squidY - p.y) / d) * 140;
      }
    }
    if (this.pearls.length > 0) {
      const pl = this.pearls[0]!;
      rx += (pl.x - this.squidX) * 0.4;
      ry += (pl.y - this.squidY) * 0.4;
    }
    if (rng() < 0.08) { rx += (rng() - 0.5) * 120; ry += (rng() - 0.5) * 120; }
    const len = Math.max(1, Math.hypot(rx, ry));
    const qx = Math.max(0, Math.min(200, Math.round((rx / len) * 100 + 100)));
    const qy = Math.max(0, Math.min(200, Math.round((ry / len) * 100 + 100)));
    return [3, qx, qy];
  }

  summary(): Record<string, unknown> {
    return {
      severed: this.severed,
      eelsZapped: this.eelsZapped,
      cannonLv: this.cannonLv,
      heartsLeft: this.hearts,
      bestStreak: this.bestStreak,
    };
  }
}

export const DEEP_TENTACLE_ESCAPE = defineTickGame<TickConfigBase, DeepTentacleEscapeSim>({
  meta: {
    id: 'deep-tentacle-escape',
    name: 'Deep Tentacle Escape',
    category: 'shooting',
    engineVersion: '1.0.0',
    description: '360° abyssal trench shooter: dodge Kraken tentacles, blast illuminated arm weak-points to sever them, fry viper eels, and upgrade Bio-Cannons.',
    instructions: 'Swim freely in 360° across the deep trench! Fire Ink Torpedoes to zap eels and sever glowing Kraken Tentacle tips before your 3 Ink Hearts break.',
    controls: 'WASD / Arrows or drag to swim; move mouse to aim; Space/Shift for Ink Cloud Dash.',
    displayOrder: 128,
    width: TENTACLE_W,
    height: TENTACLE_H,
    inputBounds: { aMax: 3, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 63,
    targetScoreByFee: [95943, 96869, 97080, 98223],
    params: {},
  },
  create: (seed, cfg) => new DeepTentacleEscapeSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 150 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
