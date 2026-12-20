import { detCos, detSin, unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { SHOOT_COS, SHOOT_SIN, shootAngleIndex, shootComboMult, shootDist2, shootFilter, shootHit } from './shooting-common.js';

export interface GalaxyDefenderConfig extends TickConfigBase {
  fireIntervalMs: number;
  bulletSpeed: number;
  shieldMax: number;
  heatPerShot: number;
  enemySpeedPct: number;
  bossEvery: number;
  startNovas: number;
  pickupDropPct: number;
}

/** Input actions. Aim coordinates are integer logical canvas points. */
export const GALAXY_DEFENDER_ACT = { aim: 0, fireOn: 1, fireOff: 2, nova: 3 } as const;

export const GD_W = 480;
export const GD_H = 640;
export const GD_CX = 240;
export const GD_CY = 340;
export const GD_PLANET_R = 34;
export const GD_SHIELD_R = 54;
export const GD_BARREL = 40;

/** 0 rock, 1 boulder, 2 dart (orbiting gunship), 3 diver (weaving kamikaze), 4 boss mothership. */
export type GalaxyDefenderKind = 0 | 1 | 2 | 3 | 4;

export interface GalaxyDefenderEnemy {
  id: number;
  kind: GalaxyDefenderKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  age: number;
  /** Orbit state for darts / boss (radians, deterministic via det tables). */
  orbiting: boolean;
  ang: number;
  angVel: number;
  orbitR: number;
  fireCd: number;
  /** Weave phase for divers. */
  phase: number;
  flash: number;
}

export interface GalaxyDefenderShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface GalaxyDefenderPickup {
  id: number;
  /** 0 repair, 1 triple shot, 2 nova charge. */
  kind: 0 | 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const KIND_R = [11, 22, 13, 10, 42];
const KIND_PTS = [10, 30, 40, 25, 600];
const KIND_DMG = [8, 18, 14, 12, 40];
const MAX_ENEMIES = 70;
const MAX_SHOTS = 90;
const MAX_ENEMY_SHOTS = 60;
// Fixed spread rotation for triple shot (about 5.6 degrees) from the deterministic table.
const SPREAD_C = SHOOT_COS[4]!;
const SPREAD_S = SHOOT_SIN[4]!;

/** Planet-defence shooter: a centre turret aims at any point, waves converge from every side. */
export class GalaxyDefenderSim extends TickSimBase {
  aimX = GD_CX;
  aimY = GD_CY - 120;
  dirX = 0;
  dirY = -1;
  firing = false;
  heat = 0;
  overheated = false;
  shield: number;
  readonly shieldMax: number;
  novas: number;
  tripleMs = 0;
  wave = 0;
  waveState: 'break' | 'spawning' | 'clearing' = 'break';
  breakMs = 1600;
  bossWave = false;
  combo = 0;
  comboMs = 0;
  maxCombo = 0;
  kills = 0;
  shotsFired = 0;
  hits = 0;
  bosses = 0;
  breached = false;
  enemies: GalaxyDefenderEnemy[] = [];
  shots: GalaxyDefenderShot[] = [];
  enemyShots: GalaxyDefenderShot[] = [];
  pickups: GalaxyDefenderPickup[] = [];
  private toSpawn = 0;
  private spawnCd = 0;
  private fireCd = 0;
  private nextId = 1;
  private readonly rng: () => number;
  private readonly speedK: number;

  constructor(seed: string, private readonly cfg: GalaxyDefenderConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:galaxy-defender`);
    this.shieldMax = cfg.shieldMax;
    this.shield = cfg.shieldMax;
    this.novas = cfg.startNovas;
    this.speedK = cfg.enemySpeedPct / 100;
  }

  get multiplier(): number {
    return shootComboMult(this.combo, 6, 5);
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0 || a === 1) {
      this.setAim(x, y);
      if (a === 1) this.firing = true;
    } else if (a === 2) {
      this.firing = false;
    } else if (a === 3) {
      this.useNova();
    }
  }

  private setAim(x: number, y: number): void {
    this.aimX = x;
    this.aimY = y;
    const dx = x - GD_CX;
    const dy = y - GD_CY;
    if (dx * dx + dy * dy < 4) return;
    const u = unitVector(dx, dy);
    this.dirX = u.x;
    this.dirY = u.y;
  }

  private useNova(): void {
    if (this.novas <= 0) return;
    this.novas -= 1;
    this.emit('nova', GD_CX, GD_CY);
    for (const e of this.enemies) {
      if (e.kind === 4) {
        this.damage(e, 15, false);
      } else {
        e.hp = 0;
        this.kill(e, 1);
      }
    }
    this.enemyShots.length = 0;
    shootFilter(this.enemies, (e) => e.hp > 0);
  }

  private spawnEnemy(kind: GalaxyDefenderKind, px?: number, py?: number): void {
    if (this.enemies.length >= MAX_ENEMIES) return;
    let x: number;
    let y: number;
    if (px !== undefined && py !== undefined) {
      x = px;
      y = py;
    } else {
      // Point on the perimeter just outside the visible field.
      const per = 2 * (GD_W + GD_H);
      const t = this.rng() * per;
      if (t < GD_W) {
        x = t;
        y = -30;
      } else if (t < GD_W + GD_H) {
        x = GD_W + 30;
        y = t - GD_W;
      } else if (t < 2 * GD_W + GD_H) {
        x = t - GD_W - GD_H;
        y = GD_H + 30;
      } else {
        x = -30;
        y = t - 2 * GD_W - GD_H;
      }
    }
    const w = this.wave;
    const baseSpeed = [56 + w * 7, 36 + w * 5, 74 + w * 4, 120 + w * 7, 46][kind]! * this.speedK;
    // Aim slightly off-centre so trajectories vary; still crosses the shield.
    const tx = GD_CX + (this.rng() - 0.5) * 60;
    const ty = GD_CY + (this.rng() - 0.5) * 60;
    const u = unitVector(tx - x, ty - y);
    const hp = kind === 4 ? 40 + w * 5 : kind === 1 ? 4 : kind === 2 ? 2 : 1;
    this.enemies.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: u.x * baseSpeed,
      vy: u.y * baseSpeed,
      r: KIND_R[kind]!,
      hp,
      maxHp: hp,
      age: 0,
      orbiting: false,
      ang: 0,
      angVel: (this.rng() < 0.5 ? -1 : 1) * (kind === 4 ? 0.22 : 0.55 + this.rng() * 0.3),
      orbitR: kind === 4 ? 200 : 150 + Math.floor(this.rng() * 50),
      fireCd: 1200 + Math.floor(this.rng() * 900),
      phase: this.rng() * 6.28,
      flash: 0,
    });
    if (kind === 4) this.emit('boss', x, y, hp);
  }

  private pickKind(): GalaxyDefenderKind {
    const w = this.wave;
    const r = this.rng();
    if (w >= 3 && r < 0.18) return 3;
    if (w >= 2 && r < 0.38) return 2;
    if (w >= 2 && r < 0.56) return 1;
    if (w === 1 && r < 0.2) return 1;
    return 0;
  }

  private startWave(): void {
    this.wave += 1;
    this.bossWave = this.wave % this.cfg.bossEvery === 0;
    this.toSpawn = this.bossWave ? 6 + this.wave * 2 : 9 + this.wave * 5;
    this.spawnCd = 300;
    this.waveState = 'spawning';
    this.emit('wave', GD_CX, GD_CY - 150, this.wave, this.bossWave ? 'BOSS WAVE' : `WAVE ${this.wave}`);
    if (this.bossWave) this.spawnEnemy(4);
  }

  private addScore(base: number, x: number, y: number, useMult: boolean): void {
    const pts = Math.floor(base * (useMult ? this.multiplier : 1));
    this.score += pts;
    this.emit('pts', x, y, pts, `+${pts}`);
  }

  private damage(e: GalaxyDefenderEnemy, dmg: number, fromShot: boolean): void {
    e.hp -= dmg;
    e.flash = 90;
    if (e.hp <= 0) this.kill(e, fromShot ? 0 : 1);
    else this.emit('hurt', e.x, e.y, e.kind);
  }

  /** mode 0: shot kill (combo), 1: nova kill (no combo growth). */
  private kill(e: GalaxyDefenderEnemy, mode: number): void {
    e.hp = 0;
    this.kills += 1;
    if (mode === 0) {
      this.combo += 1;
      this.comboMs = 1600;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    }
    this.emit('kill', e.x, e.y, e.kind);
    this.addScore(KIND_PTS[e.kind]!, e.x, e.y, mode === 0);
    if (e.kind === 1) {
      // Boulders split into two rocks flying apart.
      for (const s of [-1, 1]) {
        const before = this.enemies.length;
        this.spawnEnemy(0, e.x + s * 8, e.y);
        const n = this.enemies[before];
        if (n) {
          n.vx = e.vx * 1.2 + -e.vy * 0.5 * s;
          n.vy = e.vy * 1.2 + e.vx * 0.5 * s;
        }
      }
    } else if (e.kind === 4) {
      this.bosses += 1;
      this.novas = Math.min(3, this.novas + 1);
      this.emit('bossDown', e.x, e.y);
      this.addScore(250, e.x, e.y - 30, false);
    }
    if (e.kind !== 4 && this.rng() * 100 < this.cfg.pickupDropPct) {
      const r = this.rng();
      const kind: 0 | 1 | 2 = r < 0.45 ? 0 : r < 0.85 ? 1 : 2;
      const u = unitVector(e.x - GD_CX, e.y - GD_CY);
      this.pickups.push({ id: this.nextId++, kind, x: e.x, y: e.y, vx: -u.y * 22, vy: u.x * 22, life: 7000 });
    }
  }

  private fire(): void {
    const ox = GD_CX + this.dirX * GD_BARREL;
    const oy = GD_CY + this.dirY * GD_BARREL;
    const sp = this.cfg.bulletSpeed;
    const add = (dx: number, dy: number) => {
      if (this.shots.length < MAX_SHOTS) this.shots.push({ x: ox, y: oy, vx: dx * sp, vy: dy * sp, life: 1400 });
    };
    add(this.dirX, this.dirY);
    if (this.tripleMs > 0) {
      add(this.dirX * SPREAD_C - this.dirY * SPREAD_S, this.dirX * SPREAD_S + this.dirY * SPREAD_C);
      add(this.dirX * SPREAD_C + this.dirY * SPREAD_S, -this.dirX * SPREAD_S + this.dirY * SPREAD_C);
    }
    this.shotsFired += 1;
    this.heat += this.cfg.heatPerShot;
    if (this.heat >= 100) {
      this.heat = 100;
      this.overheated = true;
      this.emit('overheat', GD_CX, GD_CY);
    }
    this.emit('shot', ox, oy);
  }

  private hitShield(dmg: number, x: number, y: number): void {
    this.shield = Math.max(0, this.shield - dmg);
    this.combo = 0;
    this.emit('shield', x, y, dmg);
    if (this.shield <= 0 && !this.breached) {
      this.breached = true;
      this.emit('breach', GD_CX, GD_CY);
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    // Waves
    if (this.waveState === 'break') {
      this.breakMs -= ms;
      if (this.breakMs <= 0) this.startWave();
    } else if (this.waveState === 'spawning') {
      this.spawnCd -= ms;
      if (this.spawnCd <= 0 && this.toSpawn > 0) {
        this.toSpawn -= 1;
        const kind = this.pickKind();
        this.spawnEnemy(kind);
        this.spawnCd += Math.max(240, 1100 - this.wave * 110) * (0.6 + this.rng() * 0.8);
      }
      if (this.toSpawn <= 0) this.waveState = 'clearing';
    } else if (this.enemies.length === 0) {
      const bonus = 80 * this.wave + (this.bossWave ? 300 : 0);
      this.score += bonus;
      this.emit('cleared', GD_CX, GD_CY - 120, bonus, `WAVE CLEAR +${bonus}`);
      this.waveState = 'break';
      this.breakMs = 1500;
    }

    // Turret
    if (this.tripleMs > 0) this.tripleMs = Math.max(0, this.tripleMs - ms);
    this.heat = Math.max(0, this.heat - 42 * dt);
    if (this.overheated && this.heat <= 30) {
      this.overheated = false;
      this.emit('cooled', GD_CX, GD_CY);
    }
    if (this.fireCd > 0) this.fireCd -= ms;
    if (this.firing && !this.overheated && this.fireCd <= 0) {
      this.fire();
      this.fireCd += this.cfg.fireIntervalMs;
      if (this.fireCd < 0) this.fireCd = 0;
    }
    if (this.comboMs > 0) {
      this.comboMs -= ms;
      if (this.comboMs <= 0) this.combo = 0;
    }

    // Enemies
    for (const e of this.enemies) {
      e.age += ms;
      if (e.flash > 0) e.flash -= ms;
      if ((e.kind === 2 || e.kind === 4) && !e.orbiting) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const d2 = shootDist2(e.x, e.y, GD_CX, GD_CY);
        if (d2 <= e.orbitR * e.orbitR) {
          e.orbiting = true;
          // Derive the orbit angle from the arrival direction via the cos table (no atan2).
          const best = shootAngleIndex(e.x - GD_CX, e.y - GD_CY);
          e.ang = ((best + 0.125) * 2 * Math.PI) / 256;
        }
      } else if (e.orbiting) {
        e.ang += e.angVel * dt;
        if (e.kind === 2) e.orbitR = Math.max(GD_SHIELD_R + 40, e.orbitR - 3 * dt);
        e.x = GD_CX + detCos(e.ang) * e.orbitR;
        e.y = GD_CY + detSin(e.ang) * e.orbitR;
        e.fireCd -= ms;
        if (e.fireCd <= 0) {
          e.fireCd = e.kind === 4 ? 2100 : 2000 + Math.floor(this.rng() * 900);
          const u = unitVector(GD_CX - e.x, GD_CY - e.y);
          const sp = e.kind === 4 ? 120 : 105;
          const spread = e.kind === 4 ? [-1, 0, 1] : [0];
          for (const s of spread) {
            if (this.enemyShots.length >= MAX_ENEMY_SHOTS) break;
            const dx = s === 0 ? u.x : u.x * SPREAD_C - s * u.y * SPREAD_S * 3;
            const dy = s === 0 ? u.y : u.y * SPREAD_C + s * u.x * SPREAD_S * 3;
            const n = unitVector(dx, dy);
            this.enemyShots.push({ x: e.x, y: e.y, vx: n.x * sp, vy: n.y * sp, life: 6000 });
          }
          this.emit('efire', e.x, e.y, e.kind);
          if (e.kind === 4 && this.rng() < 0.35) {
            this.spawnEnemy(3, e.x, e.y);
          }
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.kind === 3) {
          // Weave sideways relative to the flight path.
          e.phase += 5 * dt;
          const sp = Math.sqrt(e.vx * e.vx + e.vy * e.vy) || 1;
          const w = detSin(e.phase) * 90 * dt;
          e.x += (-e.vy / sp) * w;
          e.y += (e.vx / sp) * w;
        }
      }
      if (e.hp > 0 && shootHit(e.x, e.y, e.r, GD_CX, GD_CY, GD_SHIELD_R)) {
        e.hp = 0;
        this.emit('impact', e.x, e.y, e.kind);
        this.hitShield(KIND_DMG[e.kind]!, e.x, e.y);
      }
    }

    // Player shots
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= ms;
      if (s.x < -40 || s.x > GD_W + 40 || s.y < -40 || s.y > GD_H + 40) s.life = 0;
      if (s.life <= 0) continue;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (shootHit(s.x, s.y, 3, e.x, e.y, e.r)) {
          s.life = 0;
          this.hits += 1;
          this.damage(e, 1, true);
          break;
        }
      }
      if (s.life <= 0) continue;
      for (const es of this.enemyShots) {
        if (es.life > 0 && shootHit(s.x, s.y, 3, es.x, es.y, 5)) {
          es.life = 0;
          s.life = 0;
          this.score += 5;
          this.emit('zap', es.x, es.y);
          break;
        }
      }
      if (s.life <= 0) continue;
      for (const p of this.pickups) {
        if (p.life > 0 && shootHit(s.x, s.y, 3, p.x, p.y, 13)) {
          p.life = 0;
          s.life = 0;
          this.collect(p);
          break;
        }
      }
    }

    // Enemy shots
    for (const es of this.enemyShots) {
      if (es.life <= 0) continue;
      es.x += es.vx * dt;
      es.y += es.vy * dt;
      es.life -= ms;
      if (shootHit(es.x, es.y, 4, GD_CX, GD_CY, GD_SHIELD_R)) {
        es.life = 0;
        this.hitShield(5, es.x, es.y);
      }
    }
    for (const p of this.pickups) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= ms;
    }

    shootFilter(this.enemies, (e) => e.hp > 0 && e.x > -120 && e.x < GD_W + 120 && e.y > -120 && e.y < GD_H + 120);
    shootFilter(this.shots, (s) => s.life > 0);
    shootFilter(this.enemyShots, (s) => s.life > 0);
    shootFilter(this.pickups, (p) => p.life > 0);
  }

  private collect(p: GalaxyDefenderPickup): void {
    if (p.kind === 0) {
      this.shield = Math.min(this.shieldMax, this.shield + 25);
      this.emit('pickup', p.x, p.y, 0, 'SHIELD +25');
    } else if (p.kind === 1) {
      this.tripleMs = 9000;
      this.emit('pickup', p.x, p.y, 1, 'TRIPLE SHOT');
    } else {
      this.novas = Math.min(3, this.novas + 1);
      this.emit('pickup', p.x, p.y, 2, 'NOVA +1');
    }
    this.score += 20;
  }

  protected override onTimeUp(): void {
    const bonus = Math.floor(this.shield * 3) + this.novas * 50;
    if (bonus > 0) {
      this.score += bonus;
      this.emit('cleared', GD_CX, GD_CY - 120, bonus, `DEFENCE BONUS +${bonus}`);
    }
  }

  summary(): Record<string, unknown> {
    return {
      wave: this.wave,
      kills: this.kills,
      bosses: this.bosses,
      maxCombo: this.maxCombo,
      shield: this.shield,
      accuracyPct: this.shotsFired > 0 ? Math.round((this.hits / this.shotsFired) * 100) : 0,
      breached: this.breached,
    };
  }
}

export const GALAXY_DEFENDER = defineTickGame<GalaxyDefenderConfig, GalaxyDefenderSim>({
  meta: {
    id: 'galaxy-defender',
    name: 'Galaxy Defender',
    category: 'shooting',
    description:
      'Guard your home planet from the orbital turret. Meteors, gunships and kamikaze divers converge from every side — aim anywhere, manage barrel heat and break the mothership waves.',
    instructions:
      'Touch or click anywhere to aim the planet turret; hold to keep firing. Firing builds barrel heat — let it cool or the gun locks briefly. Big meteors split, gunships orbit and shoot back, divers weave in fast. Shoot floating pods for shield repair, triple shot or a nova charge; a nova clears the sky. The round ends when the timer runs out or the shield collapses. Remaining shield and novas add a bonus.',
    controls: 'Tap/click and hold to aim and fire · Arrow keys rotate aim, Space fires, N or Shift for nova.',
    displayOrder: 2,
    engineVersion: '1.0.0',
    width: GD_W,
    height: GD_H,
    inputBounds: { aMax: 3, xMax: GD_W, yMax: GD_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [15070, 16470, 18540, 20067],
    params: {
      fireIntervalMs: { kind: 'int', min: 70, max: 250, def: 110, label: 'Fire interval (ms)' },
      bulletSpeed: { kind: 'int', min: 300, max: 900, def: 560, label: 'Bullet speed (px/s)' },
      shieldMax: { kind: 'int', min: 50, max: 300, def: 120, label: 'Shield strength' },
      heatPerShot: { kind: 'int', min: 0, max: 20, def: 7, label: 'Barrel heat per shot' },
      enemySpeedPct: { kind: 'int', min: 50, max: 200, def: 100, label: 'Enemy speed (%)' },
      bossEvery: { kind: 'int', min: 2, max: 8, def: 4, label: 'Boss every N waves' },
      startNovas: { kind: 'int', min: 0, max: 3, def: 1, label: 'Starting nova charges' },
      pickupDropPct: { kind: 'int', min: 0, max: 30, def: 8, label: 'Pod drop chance (%)' },
    },
  },
  create: (seed, cfg) => new GalaxyDefenderSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only; imperfection comes from the supplied rng. Acts at most every 100 ms (<= 10 inputs/s).
    if (sim.elapsedMs % 100 !== 0) return null;
    type Tgt = { x: number; y: number; vx: number; vy: number; orbiting: boolean };
    const pick = (): Tgt | null => {
      let best: Tgt | null = null;
      let bestT = Infinity;
      for (const e of sim.enemies) {
        if (e.x < -10 || e.x > GD_W + 10 || e.y < -10 || e.y > GD_H + 10) continue;
        const d = Math.sqrt(shootDist2(e.x, e.y, GD_CX, GD_CY)) - GD_SHIELD_R;
        const sp = Math.sqrt(e.vx * e.vx + e.vy * e.vy) + 1;
        const t = e.orbiting ? 2.5 + d / 300 : d / sp;
        if (t < bestT) {
          bestT = t;
          best = e;
        }
      }
      for (const s of sim.enemyShots) {
        const d = Math.sqrt(shootDist2(s.x, s.y, GD_CX, GD_CY)) - GD_SHIELD_R;
        const t = d / 110 + 0.4;
        if (t > 0.5 && t < bestT) {
          bestT = t;
          best = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, orbiting: false };
        }
      }
      return best;
    };
    if (sim.novas > 0 && sim.shield < sim.shieldMax * 0.35) {
      let near = 0;
      for (const e of sim.enemies) if (shootDist2(e.x, e.y, GD_CX, GD_CY) < 170 * 170) near += 1;
      if (near >= 4 && rng() < 0.2) return [3];
    }
    const target = pick();
    if (!target) return sim.firing ? [2] : null;
    if (sim.firing && sim.heat > 86) return [2];
    if (!sim.firing && !sim.overheated && sim.heat < 55) {
      return [1, Math.round(target.x), Math.round(target.y)];
    }
    // Lead the target with one prediction step plus a human-ish wobble.
    const dist = Math.sqrt(shootDist2(target.x, target.y, GD_CX, GD_CY));
    const t = dist / 560;
    const err = 26 * (rng() - 0.5) + (rng() < 0.15 ? 40 * (rng() - 0.5) : 0);
    const px = target.x + (target.orbiting ? 0 : target.vx * t) + err;
    const py = target.y + (target.orbiting ? 0 : target.vy * t) + err * (rng() - 0.5);
    return [0, Math.round(Math.min(GD_W, Math.max(0, px))), Math.round(Math.min(GD_H, Math.max(0, py)))];
  },
});
