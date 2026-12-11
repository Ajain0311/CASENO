import { createSeededRng } from '../rng.js';
import { clampNum, detCos, detSin, round2, unitVector } from '../det-math.js';
import type { NovaRaidConfig } from './nova-raid.js';

export const NOVA_WIDTH = 960;
export const NOVA_HEIGHT = 560;
export const NOVA_STEP_MS = 20;
export const NOVA_SHIP_X = 96;
export const NOVA_SHIP_RADIUS = 12;
const SHIP_Y_MIN = 28;
const SHIP_Y_MAX = NOVA_HEIGHT - 28;
const PLAYER_BULLET_SPEED_FACTOR = 1;
const BOMB_DAMAGE = 12;
const BOSS_FLEE_AFTER_MS = 30_000;

export type NovaEnemyKind = 'scout' | 'fighter' | 'bomber' | 'asteroid' | 'boss';
export type NovaPowerUpKind = 'power' | 'shield' | 'bomb';

export interface NovaMoveInput {
  tMs: number;
  y: number;
}

export interface NovaEnemy {
  uid: number;
  kind: NovaEnemyKind;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  vy: number;
  phase: number;
  radius: number;
  score: number;
  nextFireMs: number;
  nextSpawnMs: number;
  bornMs: number;
}

export interface NovaBullet {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  friendly: boolean;
}

export interface NovaPowerUp {
  uid: number;
  kind: NovaPowerUpKind;
  x: number;
  y: number;
}

export interface NovaStepEvents {
  kills: Array<{ x: number; y: number; kind: NovaEnemyKind; earned: number; combo: number }>;
  hits: Array<{ x: number; y: number }>;
  shipHit: boolean;
  shieldBlocked: boolean;
  pickups: Array<{ kind: NovaPowerUpKind; x: number; y: number }>;
  bossSpawned: boolean;
  newWave: number | null;
  fired: boolean;
  enemyFired: boolean;
}

const KIND_STATS: Record<
  Exclude<NovaEnemyKind, 'boss'>,
  { hp: number; speed: number; radius: number; score: number }
> = {
  scout: { hp: 1, speed: 190, radius: 16, score: 50 },
  fighter: { hp: 3, speed: 130, radius: 20, score: 140 },
  bomber: { hp: 7, speed: 80, radius: 28, score: 320 },
  asteroid: { hp: 5, speed: 110, radius: 30, score: 90 },
};

export class NovaRaidSim {
  readonly config: NovaRaidConfig;
  private readonly rng: () => number;
  private nextUid = 1;

  elapsedMs = 0;
  score = 0;
  lives: number;
  bombs: number;
  weaponLevel = 1;
  shipY = NOVA_HEIGHT / 2;
  targetY = NOVA_HEIGHT / 2;
  shieldUntilMs = -1;
  invulnUntilMs = -1;
  combo = 1;
  maxCombo = 1;
  lastKillMs = -10_000;
  lastShotMs = -10_000;
  kills = 0;
  shotsFired = 0;
  shotsHit = 0;
  bossesDefeated = 0;
  bombsUsed = 0;
  damageTaken = 0;
  pickups = 0;
  timeUp = false;

  enemies: NovaEnemy[] = [];
  bullets: NovaBullet[] = [];
  powerUps: NovaPowerUp[] = [];

  private nextSpawnMs = 700;
  private nextBossMs: number;
  private bossSpawnCount = 0;

  constructor(seed: string, config: NovaRaidConfig) {
    this.config = config;
    this.rng = createSeededRng(seed);
    this.lives = config.startLives;
    this.bombs = config.startBombs;
    this.nextBossMs = config.bossEnabled
      ? config.bossIntervalSeconds * 1000
      : Number.POSITIVE_INFINITY;
  }

  get over(): boolean {
    return this.lives <= 0 || this.timeUp;
  }

  getWave(): number {
    const w = Math.floor(this.elapsedMs / (this.config.waveSeconds * 1000)) + 1;
    return Math.min(this.config.maxWaves, Math.max(1, w));
  }

  get shieldActive(): boolean {
    return this.elapsedMs < this.shieldUntilMs;
  }

  get invulnerable(): boolean {
    return this.elapsedMs < this.invulnUntilMs;
  }

  setTargetY(y: number): void {
    this.targetY = clampNum(Math.round(y * 10) / 10, SHIP_Y_MIN, SHIP_Y_MAX);
  }

  private speedMul(): number {
    return 1 + (this.getWave() - 1) * this.config.waveSpeedStep;
  }

  private rand(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  /** Detonate a nova bomb: wipes enemy bullets and damages everything on screen. */
  useBomb(): boolean {
    if (this.over || this.bombs <= 0) return false;
    this.bombs -= 1;
    this.bombsUsed += 1;
    this.bullets = this.bullets.filter((b) => b.friendly);
    for (const e of this.enemies) {
      if (e.x < NOVA_WIDTH + 20) e.hp -= BOMB_DAMAGE;
    }
    return true;
  }

  private spawnEnemy(): void {
    const wave = this.getWave();
    const sm = this.speedMul() * this.config.difficultySpeedMultiplier;
    const weights: Array<[Exclude<NovaEnemyKind, 'boss'>, number]> = [
      ['scout', 52],
      ['fighter', 18 + wave * 6],
      ['bomber', wave >= 2 ? 3 + wave * 3 : 0],
      ['asteroid', this.config.asteroidsEnabled ? 14 : 0],
    ];
    const total = weights.reduce((s, [, w]) => s + w, 0);
    let roll = this.rng() * total;
    let kind: Exclude<NovaEnemyKind, 'boss'> = 'scout';
    for (const [k, w] of weights) {
      roll -= w;
      if (roll <= 0) {
        kind = k;
        break;
      }
    }
    const st = KIND_STATS[kind];
    const baseY = Math.round(this.rand(52, NOVA_HEIGHT - 52));
    const phase = this.rand(0, Math.PI * 2);
    const vy = kind === 'asteroid' ? this.rand(-34, 34) : 0;
    this.enemies.push({
      uid: this.nextUid++,
      kind,
      hp: st.hp,
      maxHp: st.hp,
      x: NOVA_WIDTH + 44,
      y: baseY,
      baseY,
      vx: -st.speed * sm,
      vy,
      phase,
      radius: st.radius,
      score: st.score,
      nextFireMs: this.elapsedMs + Math.round(this.rand(800, 1700)),
      nextSpawnMs: 0,
      bornMs: this.elapsedMs,
    });
  }

  private spawnBoss(): void {
    this.bossSpawnCount += 1;
    const hp = this.config.bossHp + (this.bossSpawnCount - 1) * 12;
    this.enemies.push({
      uid: this.nextUid++,
      kind: 'boss',
      hp,
      maxHp: hp,
      x: NOVA_WIDTH + 130,
      y: NOVA_HEIGHT / 2,
      baseY: NOVA_HEIGHT / 2,
      vx: -95,
      vy: 0,
      phase: 0,
      radius: 62,
      score: this.config.bossScoreValue,
      nextFireMs: this.elapsedMs + 1500,
      nextSpawnMs: this.elapsedMs + 5200,
      bornMs: this.elapsedMs,
    });
  }

  private fireEnemyBullet(e: NovaEnemy, angleOffset: number): void {
    const u = unitVector(NOVA_SHIP_X - e.x, this.shipY - e.y);
    const c = detCos(angleOffset);
    const s = detSin(angleOffset);
    const dx = u.x * c - u.y * s;
    const dy = u.x * s + u.y * c;
    const speed = this.config.enemyBulletSpeed * (1 + (this.getWave() - 1) * 0.04);
    this.bullets.push({
      uid: this.nextUid++,
      x: round2(e.x - e.radius * 0.6),
      y: round2(e.y),
      vx: round2(dx * speed),
      vy: round2(dy * speed),
      friendly: false,
    });
  }

  private hitShip(events: NovaStepEvents): void {
    if (this.invulnerable) return;
    if (this.shieldActive) {
      this.shieldUntilMs = -1;
      this.invulnUntilMs = this.elapsedMs + 600;
      events.shieldBlocked = true;
      return;
    }
    this.lives -= 1;
    this.damageTaken += 1;
    this.weaponLevel = Math.max(1, this.weaponLevel - 1);
    this.combo = 1;
    this.invulnUntilMs = this.elapsedMs + this.config.invulnMs;
    events.shipHit = true;
  }

  private killEnemy(index: number, events: NovaStepEvents): void {
    const e = this.enemies[index]!;
    if (this.elapsedMs - this.lastKillMs <= this.config.comboWindowMs) {
      this.combo = Math.min(this.config.comboCap, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.lastKillMs = this.elapsedMs;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const earned = e.kind === 'boss' ? e.score : e.score * this.combo;
    this.score += earned;
    this.kills += 1;
    if (e.kind === 'boss') this.bossesDefeated += 1;
    events.kills.push({ x: e.x, y: e.y, kind: e.kind, earned, combo: this.combo });

    if (
      this.config.powerUpsEnabled &&
      e.kind !== 'asteroid' &&
      e.kind !== 'boss' &&
      this.rng() * 100 < this.config.powerUpDropPct
    ) {
      const r = this.rng();
      const kind: NovaPowerUpKind = r < 0.45 ? 'power' : r < 0.75 ? 'shield' : 'bomb';
      this.powerUps.push({ uid: this.nextUid++, kind, x: e.x, y: e.y });
    }
    this.enemies.splice(index, 1);
  }

  private autoFire(events: NovaStepEvents): void {
    if (this.elapsedMs - this.lastShotMs < this.config.fireRateMs) return;
    this.lastShotMs = this.elapsedMs;
    const offsets =
      this.weaponLevel >= 3 ? [-0.16, 0, 0.16] : this.weaponLevel === 2 ? [-0.07, 0.07] : [0];
    const speed = this.config.bulletSpeed * PLAYER_BULLET_SPEED_FACTOR;
    for (const a of offsets) {
      this.bullets.push({
        uid: this.nextUid++,
        x: NOVA_SHIP_X + 22,
        y: round2(this.shipY),
        vx: round2(detCos(a) * speed),
        vy: round2(detSin(a) * speed),
        friendly: true,
      });
      this.shotsFired += 1;
    }
    events.fired = true;
  }

  step(stepMs: number = NOVA_STEP_MS): NovaStepEvents {
    const events: NovaStepEvents = {
      kills: [],
      hits: [],
      shipHit: false,
      shieldBlocked: false,
      pickups: [],
      bossSpawned: false,
      newWave: null,
      fired: false,
      enemyFired: false,
    };
    if (this.over) return events;

    const prevWave = this.getWave();
    this.elapsedMs += stepMs;
    const wave = this.getWave();
    if (wave > prevWave) events.newWave = wave;
    const dt = stepMs / 1000;

    // Ship glides toward the pilot's target at a fixed max speed.
    const maxMove = this.config.shipSpeed * dt;
    this.shipY = round2(
      clampNum(
        this.shipY + clampNum(this.targetY - this.shipY, -maxMove, maxMove),
        SHIP_Y_MIN,
        SHIP_Y_MAX,
      ),
    );

    this.autoFire(events);

    if (this.elapsedMs >= this.nextSpawnMs) {
      this.spawnEnemy();
      this.nextSpawnMs =
        this.elapsedMs + Math.max(this.config.spawnMinMs, this.config.spawnBaseMs - wave * 90);
    }
    if (
      this.config.bossEnabled &&
      this.elapsedMs >= this.nextBossMs &&
      !this.enemies.some((e) => e.kind === 'boss')
    ) {
      this.nextBossMs += this.config.bossIntervalSeconds * 1000;
      this.spawnBoss();
      events.bossSpawned = true;
    }

    // Enemies move + shoot
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i]!;
      if (e.kind === 'boss') {
        const fleeing = this.elapsedMs - e.bornMs > BOSS_FLEE_AFTER_MS;
        if (fleeing) {
          e.vx = 170;
        } else if (e.x > NOVA_WIDTH - 200) {
          e.x = round2(e.x + e.vx * dt);
        }
        e.phase += 1.1 * dt;
        e.y = round2(NOVA_HEIGHT / 2 + detSin(e.phase) * 150);
        if (fleeing) e.x = round2(e.x + e.vx * dt);
        if (!fleeing && this.elapsedMs >= e.nextFireMs && e.x <= NOVA_WIDTH - 200) {
          e.nextFireMs = this.elapsedMs + 1500;
          for (const off of [-0.34, -0.17, 0, 0.17, 0.34]) this.fireEnemyBullet(e, off);
          events.enemyFired = true;
        }
        if (!fleeing && this.elapsedMs >= e.nextSpawnMs && e.x <= NOVA_WIDTH - 200) {
          e.nextSpawnMs = this.elapsedMs + 5200;
          for (const dy of [-70, 70]) {
            const st = KIND_STATS.scout;
            this.enemies.push({
              uid: this.nextUid++,
              kind: 'scout',
              hp: st.hp,
              maxHp: st.hp,
              x: round2(e.x - 40),
              y: round2(e.y + dy),
              baseY: round2(e.y + dy),
              vx: -st.speed * 1.2,
              vy: 0,
              phase: this.rand(0, Math.PI * 2),
              radius: st.radius,
              score: st.score,
              nextFireMs: Number.POSITIVE_INFINITY,
              nextSpawnMs: 0,
              bornMs: this.elapsedMs,
            });
          }
        }
        if (e.x > NOVA_WIDTH + 180) this.enemies.splice(i, 1);
        continue;
      }

      e.x = round2(e.x + e.vx * dt);
      e.phase += 2.4 * dt;
      if (e.kind === 'scout') {
        e.y = round2(clampNum(e.baseY + detSin(e.phase) * 70, 30, NOVA_HEIGHT - 30));
      } else if (e.kind === 'asteroid') {
        e.baseY = round2(e.baseY + e.vy * dt);
        e.y = round2(clampNum(e.baseY, 30, NOVA_HEIGHT - 30));
      } else {
        e.y = round2(clampNum(e.baseY + detSin(e.phase * 0.5) * 26, 30, NOVA_HEIGHT - 30));
        if (this.elapsedMs >= e.nextFireMs && e.x < NOVA_WIDTH - 40 && e.x > 260) {
          if (e.kind === 'fighter') {
            e.nextFireMs = this.elapsedMs + 1900;
            this.fireEnemyBullet(e, 0);
          } else {
            e.nextFireMs = this.elapsedMs + 2500;
            for (const off of [-0.28, 0, 0.28]) this.fireEnemyBullet(e, off);
          }
          events.enemyFired = true;
        }
      }
      if (e.x < -80) this.enemies.splice(i, 1);
    }

    // Bullets
    for (let bi = this.bullets.length - 1; bi >= 0; bi -= 1) {
      const b = this.bullets[bi]!;
      b.x = round2(b.x + b.vx * dt);
      b.y = round2(b.y + b.vy * dt);
      if (b.x < -20 || b.x > NOVA_WIDTH + 20 || b.y < -20 || b.y > NOVA_HEIGHT + 20) {
        this.bullets.splice(bi, 1);
        continue;
      }
      if (b.friendly) {
        let consumed = false;
        for (let ei = this.enemies.length - 1; ei >= 0; ei -= 1) {
          const e = this.enemies[ei]!;
          const dx = b.x - e.x;
          const dy = b.y - e.y;
          const r = e.radius + 5;
          if (dx * dx + dy * dy <= r * r) {
            this.shotsHit += 1;
            e.hp -= 1;
            consumed = true;
            if (e.hp <= 0) this.killEnemy(ei, events);
            else events.hits.push({ x: b.x, y: b.y });
            break;
          }
        }
        if (consumed) this.bullets.splice(bi, 1);
      } else {
        const dx = b.x - NOVA_SHIP_X;
        const dy = b.y - this.shipY;
        const r = NOVA_SHIP_RADIUS + 5;
        if (dx * dx + dy * dy <= r * r) {
          this.bullets.splice(bi, 1);
          this.hitShip(events);
        }
      }
    }

    // Bomb-damaged enemies that were not killed by a bullet this step
    for (let ei = this.enemies.length - 1; ei >= 0; ei -= 1) {
      if (this.enemies[ei]!.hp <= 0) this.killEnemy(ei, events);
    }

    // Ramming
    for (let ei = this.enemies.length - 1; ei >= 0; ei -= 1) {
      const e = this.enemies[ei]!;
      const dx = e.x - NOVA_SHIP_X;
      const dy = e.y - this.shipY;
      const r = e.radius + NOVA_SHIP_RADIUS - 4;
      if (dx * dx + dy * dy <= r * r) {
        this.hitShip(events);
        if (e.kind !== 'boss') this.enemies.splice(ei, 1);
      }
    }

    // Power-ups
    for (let pi = this.powerUps.length - 1; pi >= 0; pi -= 1) {
      const p = this.powerUps[pi]!;
      p.x = round2(p.x - 90 * dt);
      const dx = p.x - NOVA_SHIP_X;
      const dy = p.y - this.shipY;
      if (dx * dx + dy * dy <= 26 * 26) {
        this.pickups += 1;
        this.score += 100;
        if (p.kind === 'power') {
          if (this.weaponLevel < 3) this.weaponLevel += 1;
          else this.score += 200;
        } else if (p.kind === 'shield') {
          this.shieldUntilMs = this.elapsedMs + this.config.shieldSeconds * 1000;
        } else if (this.bombs < this.config.maxBombs) {
          this.bombs += 1;
        } else {
          this.score += 150;
        }
        events.pickups.push({ kind: p.kind, x: p.x, y: p.y });
        this.powerUps.splice(pi, 1);
      } else if (p.x < -30) {
        this.powerUps.splice(pi, 1);
      }
    }

    if (this.combo > 1 && this.elapsedMs - this.lastKillMs > this.config.comboWindowMs) {
      this.combo = 1;
    }

    if (this.lives > 0 && this.elapsedMs >= this.config.sessionDurationSeconds * 1000) {
      this.timeUp = true;
      this.score += this.lives * this.config.lifeBonusScore;
    }
    return events;
  }
}
