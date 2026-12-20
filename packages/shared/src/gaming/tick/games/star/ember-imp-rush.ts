import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const IMP_W = 960;
export const IMP_H = 560;

export type ImpEnemyKind = 'bat' | 'slime' | 'golem' | 'boss';

export interface ImpEnemy {
  id: number;
  kind: ImpEnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  flashMs: number;
}

export interface ImpBolt {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  dmg: number;
}

export interface ImpGem {
  id: number;
  x: number;
  y: number;
  kind: 'xp' | 'upgrade' | 'heart';
  ttlMs: number;
}

export class EmberImpRushSim extends TickSimBase {
  private readonly rng: () => number;
  enemies: ImpEnemy[] = [];
  bolts: ImpBolt[] = [];
  gems: ImpGem[] = [];
  nextId = 1;

  impX = IMP_W * 0.5;
  impY = IMP_H * 0.5;
  impVx = 0;
  impVy = 0;
  moveDirX = 0;
  moveDirY = 0;
  aimX = IMP_W * 0.7;
  aimY = IMP_H * 0.5;
  hasManualAim = false;

  hearts = 3;
  maxHearts = 3;
  weaponLevel = 1; // 1..3
  dashMs = 0;
  dashCooldownMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;
  bossSpawnedAt = 0;

  wave = 1;
  kills = 0;
  streak = 1;
  bestStreak = 1;
  streakDecayMs = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ember-imp-rush:arena`);
    this.spawnWaveEnemy('bat');
    this.spawnWaveEnemy('bat');
    this.spawnWaveEnemy('slime');
  }

  private spawnWaveEnemy(forceKind?: ImpEnemyKind): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const side = Math.floor(this.rng() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = -28; y = 40 + this.rng() * (IMP_H - 80); }
    else if (side === 1) { x = IMP_W + 28; y = 40 + this.rng() * (IMP_H - 80); }
    else if (side === 2) { x = 40 + this.rng() * (IMP_W - 80); y = -28; }
    else { x = 40 + this.rng() * (IMP_W - 80); y = IMP_H + 28; }

    let kind: ImpEnemyKind = forceKind ?? 'bat';
    if (!forceKind) {
      const r = this.rng();
      if (diff > 0.35 && r < 0.18) kind = 'golem';
      else if (r < 0.52) kind = 'slime';
      else kind = 'bat';
    }

    const hp = kind === 'boss' ? 22 : kind === 'golem' ? 5 : kind === 'slime' ? 2 : 1;
    const radius = kind === 'boss' ? 38 : kind === 'golem' ? 24 : kind === 'slime' ? 18 : 14;
    this.enemies.push({ id: this.nextId++, kind, x, y, vx: 0, vy: 0, hp, maxHp: hp, radius, flashMs: 0 });
  }

  /**
   * a: 0=moveTarget(x:0..960, y:0..560), 1=aim(x:0..960, y:0..560), 2=jetDash, 3=moveVec(x:0..200, y:0..200 where 100=0)
   */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.impX;
      const dy = y - this.impY;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        this.moveDirX = dx / len;
        this.moveDirY = dy / len;
      } else {
        this.moveDirX = 0;
        this.moveDirY = 0;
      }
    } else if (a === 1) {
      this.aimX = x;
      this.aimY = y;
      this.hasManualAim = true;
    } else if (a === 2) {
      if (this.dashCooldownMs <= 0) {
        this.dashMs = 280;
        this.dashCooldownMs = 1500;
        this.invulnMs = Math.max(this.invulnMs, 360);
        // Flame ring blast damages enemies nearby!
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.impX, e.y - this.impY) < 120) {
            e.hp -= 3;
            e.flashMs = 140;
          }
        }
        this.emit('power', Math.round(this.impX), Math.round(this.impY), 30, 'RING DASH!');
      }
    } else if (a === 3) {
      this.moveDirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.moveDirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  private damageImp(): void {
    if (this.invulnMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.weaponLevel = Math.max(1, this.weaponLevel - 1);
    this.emit('bad', Math.round(this.impX), Math.round(this.impY), 0, 'SCORCHED!');
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.wave = 1 + Math.floor(this.elapsedMs / 15000);

    if (this.dashMs > 0) this.dashMs = Math.max(0, this.dashMs - ms);
    if (this.dashCooldownMs > 0) this.dashCooldownMs = Math.max(0, this.dashCooldownMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.streakDecayMs > 0) {
      this.streakDecayMs -= ms;
      if (this.streakDecayMs <= 0 && this.streak > 1) {
        this.streak -= 1;
        this.streakDecayMs = 2400;
      }
    }

    // Jetpack smooth acceleration
    const moveSpd = this.dashMs > 0 ? 520 : 245;
    const tx = this.moveDirX * moveSpd;
    const ty = this.moveDirY * moveSpd;
    this.impVx += (tx - this.impVx) * Math.min(1, dt * 11);
    this.impVy += (ty - this.impVy) * Math.min(1, dt * 11);
    this.impX = Math.max(28, Math.min(IMP_W - 28, this.impX + this.impVx * dt));
    this.impY = Math.max(28, Math.min(IMP_H - 28, this.impY + this.impVy * dt));

    // Spawn waves + Kiln Core Boss every 18s
    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.enemies.length < 22) {
      this.spawnCdMs = Math.max(360, 1020 - diff * 580);
      this.spawnWaveEnemy();
    }
    if (this.elapsedMs >= 16000 && Math.floor(this.elapsedMs / 18000) > this.bossSpawnedAt) {
      this.bossSpawnedAt = Math.floor(this.elapsedMs / 18000);
      this.spawnWaveEnemy('boss');
      this.emit('milestone', IMP_W / 2, 100, 0, 'KILN CORE BOSS!');
    }

    // Auto-fire twin-stick bolts toward aim or nearest enemy
    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = this.weaponLevel >= 3 ? 175 : 220;
      let dirX = 1;
      let dirY = 0;
      if (this.hasManualAim) {
        const dx = this.aimX - this.impX;
        const dy = this.aimY - this.impY;
        const len = Math.max(1, Math.hypot(dx, dy));
        dirX = dx / len;
        dirY = dy / len;
      } else if (this.enemies.length > 0) {
        let best = this.enemies[0]!;
        let bestD = Infinity;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - this.impX, e.y - this.impY);
          if (d < bestD) { bestD = d; best = e; }
        }
        const len = Math.max(1, bestD);
        dirX = (best.x - this.impX) / len;
        dirY = (best.y - this.impY) / len;
      }
      const baseAngle = Math.atan2(dirY, dirX);
      const angles = this.weaponLevel === 1 ? [0] : this.weaponLevel === 2 ? [-0.14, 0.14] : [-0.22, 0, 0.22];
      for (const off of angles) {
        const a = baseAngle + off;
        this.bolts.push({
          id: this.nextId++,
          x: this.impX + Math.cos(a) * 18,
          y: this.impY + Math.sin(a) * 18,
          vx: Math.cos(a) * 580,
          vy: Math.sin(a) * 580,
          lifeMs: 1400,
          dmg: 1,
        });
      }
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.lifeMs -= ms;
    }

    // Move enemies & handle collisions
    for (const e of this.enemies) {
      if (e.flashMs > 0) e.flashMs = Math.max(0, e.flashMs - ms);
      const dx = this.impX - e.x;
      const dy = this.impY - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const eSpd = e.kind === 'boss' ? 72 : e.kind === 'golem' ? 88 + diff * 30 : e.kind === 'slime' ? 115 + diff * 40 : 158 + diff * 50;
      e.vx = (dx / dist) * eSpd;
      e.vy = (dy / dist) * eSpd;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      for (const b of this.bolts) {
        if (b.lifeMs <= 0) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= e.radius + 9) {
          b.lifeMs = 0;
          e.hp -= b.dmg;
          e.flashMs = 100;
          if (e.hp <= 0) break;
        }
      }

      if (e.hp <= 0) {
        this.kills += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        this.streakDecayMs = 3000;
        const pts = (e.kind === 'boss' ? 320 : e.kind === 'golem' ? 80 : 35) * this.streak;
        this.score += pts;
        this.emit(e.kind === 'boss' ? 'clear' : 'score', Math.round(e.x), Math.round(e.y), pts, e.kind === 'boss' ? `BOSS +${pts}` : `+${pts}`);
        const dropRoll = this.rng();
        const kind = e.kind === 'boss' || dropRoll < 0.14 ? 'upgrade' : dropRoll < 0.20 && this.hearts < 3 ? 'heart' : 'xp';
        this.gems.push({ id: this.nextId++, x: e.x, y: e.y, kind, ttlMs: 8500 });
        continue;
      }

      if (Math.hypot(e.x - this.impX, e.y - this.impY) < e.radius + 18) {
        this.damageImp();
      }
    }

    // Gem pickup & magnetism
    for (const gem of this.gems) {
      gem.ttlMs -= ms;
      const dx = this.impX - gem.x;
      const dy = this.impY - gem.y;
      const d = Math.hypot(dx, dy);
      if (d < 120 && d > 1) {
        gem.x += (dx / d) * 260 * dt;
        gem.y += (dy / d) * 260 * dt;
      }
      if (d < 28) {
        gem.ttlMs = 0;
        if (gem.kind === 'upgrade') {
          this.weaponLevel = Math.min(3, this.weaponLevel + 1);
          this.score += 120;
          this.emit('power', Math.round(gem.x), Math.round(gem.y), 120, `WEAPON LV${this.weaponLevel}!`);
        } else if (gem.kind === 'heart') {
          this.hearts = Math.min(3, this.hearts + 1);
          this.score += 80;
          this.emit('good', Math.round(gem.x), Math.round(gem.y), 80, '+1 HEART');
        } else {
          this.score += 25 * this.streak;
          this.emit('good', Math.round(gem.x), Math.round(gem.y), 25 * this.streak, `+${25 * this.streak}`);
        }
      }
    }

    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.bolts = this.bolts.filter((b) => b.lifeMs > 0 && b.x > -30 && b.x < IMP_W + 30 && b.y > -30 && b.y < IMP_H + 30);
    this.gems = this.gems.filter((g) => g.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    // Find nearest threat to kite away from, or gem to grab
    let repulseX = 0;
    let repulseY = 0;
    for (const e of this.enemies) {
      const dx = this.impX - e.x;
      const dy = this.impY - e.y;
      const d = Math.hypot(dx, dy);
      if (d < 170 && d > 1) {
        repulseX += (dx / d) * (170 - d);
        repulseY += (dy / d) * (170 - d);
      }
    }
    if (Math.hypot(repulseX, repulseY) > 65 && this.dashCooldownMs <= 0 && rng() > 0.4) {
      return [2];
    }

    let vx = IMP_W / 2 - this.impX;
    let vy = IMP_H / 2 - this.impY;
    if (Math.hypot(repulseX, repulseY) > 20) {
      vx = repulseX;
      vy = repulseY;
    } else if (this.gems.length > 0) {
      const g = this.gems[0]!;
      vx = g.x - this.impX;
      vy = g.y - this.impY;
    }
    if (rng() < 0.08) { vx += (rng() - 0.5) * 140; vy += (rng() - 0.5) * 140; }
    const len = Math.max(1, Math.hypot(vx, vy));
    const qx = Math.max(0, Math.min(200, Math.round((vx / len) * 100 + 100)));
    const qy = Math.max(0, Math.min(200, Math.round((vy / len) * 100 + 100)));
    return [3, qx, qy];
  }

  summary(): Record<string, unknown> {
    return {
      kills: this.kills,
      wave: this.wave,
      weaponLevel: this.weaponLevel,
      heartsLeft: this.hearts,
      bestStreak: this.bestStreak,
    };
  }
}

export const EMBER_IMP_RUSH = defineTickGame<TickConfigBase, EmberImpRushSim>({
  meta: {
    id: 'ember-imp-rush',
    name: 'Ember Imp Rush',
    category: 'shooting',
    engineVersion: '1.0.0',
    description: '360° volcanic jetpack arena shooter: weave through swarming furnace enemies, aim magma bolts, flame-dash swarms, and break Kiln Core bosses.',
    instructions: 'Fly freely across the blazing kiln arena! Your heat-cannons track enemies or your cursor. Collect Ember Shards to upgrade spread shots and survive all waves!',
    controls: 'WASD / Arrows or drag to fly; move mouse/pointer to aim; Space/Shift for Flame-Ring Dash.',
    displayOrder: 105,
    width: IMP_W,
    height: IMP_H,
    inputBounds: { aMax: 3, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 87,
    targetScoreByFee: [94713, 96444, 96580, 97923],
    params: {},
  },
  create: (seed, cfg) => new EmberImpRushSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 150 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
