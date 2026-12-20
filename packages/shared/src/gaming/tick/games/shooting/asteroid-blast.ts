import { unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { SHOOT_ANG_N, SHOOT_COS, SHOOT_SIN, shootAngWrap, shootAngleIndex, shootFilter, shootHit, shootRandInt } from './shooting-common.js';

export interface AsteroidBlastConfig extends TickConfigBase {
  startLives: number;
  turnRate: number;
  thrustPower: number;
  fireCooldownMs: number;
  rockSpeedPct: number;
  startRocks: number;
  ufosEnabled: boolean;
  extraLifeEvery: number;
}

/**
 * a=0 control bits in x (1 left, 2 right, 4 thrust, 8 fire); a=1 steer toward (x,y) with
 * auto-fire (touch); a=2 release steer; a=3 hyperspace jump.
 */
export const ASTEROID_BLAST_ACT = { keys: 0, steer: 1, release: 2, hyperspace: 3 } as const;
export const AB_KEY = { left: 1, right: 2, thrust: 4, fire: 8 } as const;

export const AB_W = 640;
export const AB_H = 400;
export const AB_SHIP_R = 10;
const ROCK_R = [0, 12, 22, 38];
const ROCK_PTS = [0, 100, 50, 20];
const MAX_ROCKS = 48;
const BULLET_SPEED = 430;
const BULLET_LIFE = 950;
const MAX_BULLETS = 6;

export interface AsteroidBlastRock {
  id: number;
  size: 1 | 2 | 3;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface AsteroidBlastBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  enemy: boolean;
}

export interface AsteroidBlastUfo {
  id: number;
  small: boolean;
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
  fireCd: number;
  r: number;
}

const wrap = (v: number, max: number) => (v < 0 ? v + max : v >= max ? v - max : v);

/** Wrap-around rock blaster: integer headings from the det table, thrust with inertia. */
export class AsteroidBlastSim extends TickSimBase {
  x = AB_W / 2;
  y = AB_H / 2;
  vx = 0;
  vy = 0;
  /** Heading index 0..255 into the shared det table (0 = east, 192 = north). */
  heading = 192;
  keys = 0;
  steering = false;
  steerX = 0;
  steerY = 0;
  thrusting = false;
  lives: number;
  invulnMs = 2000;
  deadMs = 0;
  hyperCd = 0;
  wave = 0;
  waveBreakMs = 900;
  rocks: AsteroidBlastRock[] = [];
  bullets: AsteroidBlastBullet[] = [];
  ufo: AsteroidBlastUfo | null = null;
  kills = 0;
  ufoKills = 0;
  shotsFired = 0;
  hits = 0;
  private fireCd = 0;
  private ufoCd: number;
  private nextLifeAt: number;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: AsteroidBlastConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:asteroid-blast`);
    this.lives = cfg.startLives;
    this.ufoCd = shootRandInt(this.rng, 14000, 20000);
    this.nextLifeAt = cfg.extraLifeEvery;
  }

  get alive(): boolean {
    return this.deadMs <= 0;
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.keys = x & 15;
      this.steering = false;
    } else if (a === 1) {
      this.steering = true;
      this.steerX = x;
      this.steerY = y;
    } else if (a === 2) {
      this.steering = false;
    } else if (a === 3) {
      if (this.hyperCd > 0 || !this.alive) return;
      this.hyperCd = 4000;
      this.emit('hyperOut', this.x, this.y);
      this.x = 40 + Math.floor(this.rng() * (AB_W - 80));
      this.y = 40 + Math.floor(this.rng() * (AB_H - 80));
      this.vx = 0;
      this.vy = 0;
      this.invulnMs = Math.max(this.invulnMs, 500);
      this.emit('hyperIn', this.x, this.y);
    }
  }

  private spawnRock(size: 1 | 2 | 3, x: number, y: number, ang: number, speed: number): void {
    if (this.rocks.length >= MAX_ROCKS) return;
    const k = shootAngWrap(ang);
    this.rocks.push({ id: this.nextId++, size, x, y, vx: SHOOT_COS[k]! * speed, vy: SHOOT_SIN[k]! * speed, r: ROCK_R[size]! });
  }

  private startWave(): void {
    this.wave += 1;
    const n = Math.min(10, this.cfg.startRocks + this.wave - 1);
    const sp = (28 + this.wave * 4) * (this.cfg.rockSpeedPct / 100);
    for (let i = 0; i < n; i += 1) {
      // Edge spawn, never on top of the ship.
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 8; tries += 1) {
        if (this.rng() < 0.5) {
          x = this.rng() * AB_W;
          y = this.rng() < 0.5 ? 0 : AB_H - 1;
        } else {
          x = this.rng() < 0.5 ? 0 : AB_W - 1;
          y = this.rng() * AB_H;
        }
        const dx = x - this.x;
        const dy = y - this.y;
        if (dx * dx + dy * dy > 160 * 160) break;
      }
      this.spawnRock(3, x, y, Math.floor(this.rng() * SHOOT_ANG_N), sp * (0.7 + this.rng() * 0.6));
    }
    this.emit('wave', AB_W / 2, AB_H / 2, this.wave, `WAVE ${this.wave}`);
  }

  private addScore(pts: number, x: number, y: number): void {
    this.score += pts;
    this.emit('pts', x, y, pts, `+${pts}`);
    if (this.cfg.extraLifeEvery > 0 && this.score >= this.nextLifeAt) {
      this.nextLifeAt += this.cfg.extraLifeEvery;
      this.lives = Math.min(9, this.lives + 1);
      this.emit('life', this.x, this.y, this.lives, 'EXTRA SHIP');
    }
  }

  private breakRock(rock: AsteroidBlastRock): void {
    rock.r = -1;
    this.kills += 1;
    this.emit('rock', rock.x, rock.y, rock.size);
    this.addScore(ROCK_PTS[rock.size]!, rock.x, rock.y);
    if (rock.size > 1) {
      const sp = Math.sqrt(rock.vx * rock.vx + rock.vy * rock.vy) * 1.35 + 12;
      const base = shootAngleIndex(rock.vx, rock.vy);
      const spread = 20 + Math.floor(this.rng() * 24);
      const child = (rock.size - 1) as 1 | 2;
      this.spawnRock(child, rock.x, rock.y, base + spread, sp);
      this.spawnRock(child, rock.x, rock.y, base - spread, sp);
    }
  }

  private killShip(): void {
    if (this.invulnMs > 0 || !this.alive) return;
    this.lives -= 1;
    this.emit('shipDown', this.x, this.y, this.lives);
    if (this.lives <= 0) {
      this.end();
      return;
    }
    this.deadMs = 1400;
  }

  private respawn(): void {
    this.x = AB_W / 2;
    this.y = AB_H / 2;
    this.vx = 0;
    this.vy = 0;
    this.heading = 192;
    this.invulnMs = 2500;
    this.emit('respawn', this.x, this.y);
  }

  private fire(): void {
    if (this.fireCd > 0) return;
    let mine = 0;
    for (const b of this.bullets) if (!b.enemy) mine += 1;
    if (mine >= MAX_BULLETS) return;
    const c = SHOOT_COS[this.heading]!;
    const s = SHOOT_SIN[this.heading]!;
    this.bullets.push({ x: this.x + c * 14, y: this.y + s * 14, vx: c * BULLET_SPEED + this.vx * 0.5, vy: s * BULLET_SPEED + this.vy * 0.5, life: BULLET_LIFE, enemy: false });
    this.fireCd = this.cfg.fireCooldownMs;
    this.shotsFired += 1;
    this.emit('shoot', this.x, this.y);
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.fireCd > 0) this.fireCd -= ms;
    if (this.hyperCd > 0) this.hyperCd -= ms;
    if (this.invulnMs > 0) this.invulnMs -= ms;

    if (this.waveBreakMs > 0) {
      this.waveBreakMs -= ms;
      if (this.waveBreakMs <= 0) this.startWave();
    }

    // Ship
    this.thrusting = false;
    if (!this.alive) {
      this.deadMs -= ms;
      if (this.deadMs <= 0) this.respawn();
    } else {
      const turn = this.cfg.turnRate;
      let wantFire = false;
      if (this.steering) {
        const dx = this.steerX - this.x;
        const dy = this.steerY - this.y;
        const target = shootAngleIndex(dx, dy);
        const d = ((target - this.heading + 384) % 256) - 128;
        if (Math.abs(d) <= turn) this.heading = target;
        else this.heading = shootAngWrap(this.heading + Math.sign(d) * turn);
        wantFire = Math.abs(d) <= 8;
        this.thrusting = dx * dx + dy * dy > 170 * 170;
      } else {
        if (this.keys & AB_KEY.left) this.heading = shootAngWrap(this.heading - turn);
        if (this.keys & AB_KEY.right) this.heading = shootAngWrap(this.heading + turn);
        this.thrusting = (this.keys & AB_KEY.thrust) !== 0;
        wantFire = (this.keys & AB_KEY.fire) !== 0;
      }
      if (this.thrusting) {
        this.vx += SHOOT_COS[this.heading]! * this.cfg.thrustPower * dt;
        this.vy += SHOOT_SIN[this.heading]! * this.cfg.thrustPower * dt;
      }
      const drag = 1 - 0.6 * dt;
      this.vx *= drag;
      this.vy *= drag;
      const sp2 = this.vx * this.vx + this.vy * this.vy;
      if (sp2 > 260 * 260) {
        const u = unitVector(this.vx, this.vy);
        this.vx = u.x * 260;
        this.vy = u.y * 260;
      }
      this.x = wrap(this.x + this.vx * dt, AB_W);
      this.y = wrap(this.y + this.vy * dt, AB_H);
      if (wantFire) this.fire();
    }

    // Rocks
    for (const r of this.rocks) {
      r.x = wrap(r.x + r.vx * dt, AB_W);
      r.y = wrap(r.y + r.vy * dt, AB_H);
      if (r.r > 0 && this.alive && this.invulnMs <= 0 && shootHit(r.x, r.y, r.r * 0.85, this.x, this.y, AB_SHIP_R)) {
        this.breakRock(r);
        this.killShip();
      }
    }

    // UFO
    if (this.ufo) {
      const u = this.ufo;
      u.x += u.vx * dt;
      u.phase += dt * 2;
      // Triangle-wave zigzag (deterministic, no trig).
      const tri = u.phase % 2;
      u.y = u.baseY + (tri < 1 ? tri : 2 - tri) * 60;
      u.fireCd -= ms;
      if (u.fireCd <= 0 && this.alive) {
        u.fireCd = u.small ? 1100 : 1500;
        let dir: { x: number; y: number };
        if (u.small) {
          // Small saucers aim (with a little seeded spread).
          const k = shootAngleIndex(this.x - u.x, this.y - u.y) + Math.floor(this.rng() * 13) - 6;
          dir = { x: SHOOT_COS[shootAngWrap(k)]!, y: SHOOT_SIN[shootAngWrap(k)]! };
        } else {
          const k = Math.floor(this.rng() * SHOOT_ANG_N);
          dir = { x: SHOOT_COS[k]!, y: SHOOT_SIN[k]! };
        }
        this.bullets.push({ x: u.x, y: u.y, vx: dir.x * 230, vy: dir.y * 230, life: 1600, enemy: true });
        this.emit('ufoFire', u.x, u.y);
      }
      if (u.x < -30 || u.x > AB_W + 30) this.ufo = null;
      else if (this.alive && this.invulnMs <= 0 && shootHit(u.x, u.y, u.r, this.x, this.y, AB_SHIP_R)) {
        this.emit('ufoDown', u.x, u.y, u.small ? 1 : 0);
        this.ufo = null;
        this.killShip();
      }
    } else if (this.cfg.ufosEnabled && this.wave >= 2) {
      this.ufoCd -= ms;
      if (this.ufoCd <= 0) {
        this.ufoCd = shootRandInt(this.rng, 15000, 24000) - Math.min(6000, this.wave * 600);
        const small = this.wave >= 4 && this.rng() < 0.5;
        const left = this.rng() < 0.5;
        this.ufo = {
          id: this.nextId++,
          small,
          x: left ? -20 : AB_W + 20,
          y: 0,
          vx: (left ? 1 : -1) * (small ? 110 : 80),
          baseY: 50 + Math.floor(this.rng() * (AB_H - 160)),
          phase: 0,
          fireCd: 900,
          r: small ? 10 : 16,
        };
        this.emit('ufo', this.ufo.x, this.ufo.baseY, small ? 1 : 0);
      }
    }

    // Bullets
    for (const b of this.bullets) {
      b.x = wrap(b.x + b.vx * dt, AB_W);
      b.y = wrap(b.y + b.vy * dt, AB_H);
      b.life -= ms;
      if (b.life <= 0) continue;
      if (b.enemy) {
        if (this.alive && this.invulnMs <= 0 && shootHit(b.x, b.y, 2, this.x, this.y, AB_SHIP_R)) {
          b.life = 0;
          this.killShip();
        }
        continue;
      }
      for (const r of this.rocks) {
        if (r.r > 0 && shootHit(b.x, b.y, 2, r.x, r.y, r.r)) {
          b.life = 0;
          this.hits += 1;
          this.breakRock(r);
          break;
        }
      }
      if (b.life > 0 && this.ufo && shootHit(b.x, b.y, 2, this.ufo.x, this.ufo.y, this.ufo.r + 2)) {
        b.life = 0;
        this.hits += 1;
        this.ufoKills += 1;
        const pts = this.ufo.small ? 1000 : 200;
        this.emit('ufoDown', this.ufo.x, this.ufo.y, this.ufo.small ? 1 : 0);
        this.addScore(pts, this.ufo.x, this.ufo.y);
        this.ufo = null;
      }
    }
    shootFilter(this.rocks, (r) => r.r > 0);
    shootFilter(this.bullets, (b) => b.life > 0);

    if (this.rocks.length === 0 && this.waveBreakMs <= 0 && this.wave > 0) {
      const bonus = 150 * this.wave;
      this.addScore(bonus, AB_W / 2, AB_H / 2 - 30);
      this.emit('cleared', AB_W / 2, AB_H / 2, bonus, `SECTOR CLEAR +${bonus}`);
      this.waveBreakMs = 1800;
    }
  }

  protected override onTimeUp(): void {
    const bonus = this.lives * 250;
    if (bonus > 0) {
      this.score += bonus;
      this.emit('cleared', AB_W / 2, AB_H / 2, bonus, `SHIPS BONUS +${bonus}`);
    }
  }

  summary(): Record<string, unknown> {
    return {
      wave: this.wave,
      rocks: this.kills,
      ufos: this.ufoKills,
      lives: this.lives,
      accuracyPct: this.shotsFired > 0 ? Math.round((this.hits / this.shotsFired) * 100) : 0,
    };
  }
}

export const ASTEROID_BLAST = defineTickGame<AsteroidBlastConfig, AsteroidBlastSim>({
  meta: {
    id: 'asteroid-blast',
    name: 'Asteroid Blast',
    category: 'shooting',
    description:
      'Pilot a nimble wedge ship through a wrap-around rock field. Blast big asteroids into smaller, faster fragments, dodge saucer fire and keep your momentum under control.',
    instructions:
      'Keyboard: Left/Right rotate, Up thrusts, Space fires, H or Shift jumps to hyperspace. Touch: hold anywhere to turn toward that point and auto-fire; hold far from the ship to thrust toward it. The screen wraps at every edge. Large rocks split into two medium, medium into two small. Saucers appear from wave 2 — small ones aim at you and are worth 1000. You start with 3 ships and earn an extra ship every 10,000 points; leftover ships add a bonus when time runs out.',
    controls: 'Arrows rotate/thrust, Space fires, H hyperspace · Touch: hold to aim/auto-fire, hold far to thrust.',
    displayOrder: 5,
    engineVersion: '1.0.0',
    width: AB_W,
    height: AB_H,
    inputBounds: { aMax: 3, xMax: AB_W, yMax: AB_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [24070, 25460, 26828, 28100],
    params: {
      startLives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Ships' },
      turnRate: { kind: 'int', min: 1, max: 6, def: 3, label: 'Turn rate (heading steps per tick)' },
      thrustPower: { kind: 'int', min: 100, max: 600, def: 300, label: 'Thrust power' },
      fireCooldownMs: { kind: 'int', min: 80, max: 500, def: 170, label: 'Fire cooldown (ms)' },
      rockSpeedPct: { kind: 'int', min: 50, max: 200, def: 100, label: 'Rock speed (%)' },
      startRocks: { kind: 'int', min: 2, max: 8, def: 4, label: 'Large rocks in wave 1' },
      ufosEnabled: { kind: 'bool', def: true, label: 'Saucers' },
      extraLifeEvery: { kind: 'int', min: 0, max: 50000, def: 10000, label: 'Extra ship every (points, 0 = off)' },
    },
  },
  create: (seed, cfg) => new AsteroidBlastSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only; decides every 100 ms (<= 10 inputs/s) using key bits.
    if (sim.elapsedMs % 100 !== 0) return null;
    if (!sim.alive) return sim.keys !== 0 ? [0, 0] : null;
    // Wrapped deltas
    const wd = (d: number, m: number) => (d > m / 2 ? d - m : d < -m / 2 ? d + m : d);
    let best: { x: number; y: number; vx: number; vy: number; d: number } | null = null;
    let danger: { dx: number; dy: number } | null = null;
    for (const r of sim.rocks) {
      const dx = wd(r.x - sim.x, AB_W);
      const dy = wd(r.y - sim.y, AB_H);
      const d = Math.sqrt(dx * dx + dy * dy) - r.r;
      // Closest approach in the next 0.8 s
      const rvx = r.vx - sim.vx;
      const rvy = r.vy - sim.vy;
      const tca = Math.max(0, Math.min(0.8, -(dx * rvx + dy * rvy) / (rvx * rvx + rvy * rvy + 1e-6)));
      const cx = dx + rvx * tca;
      const cy = dy + rvy * tca;
      if (cx * cx + cy * cy < (r.r + 22) * (r.r + 22)) danger = { dx, dy };
      if (!best || d < best.d) best = { x: dx, y: dy, vx: r.vx, vy: r.vy, d };
    }
    if (sim.ufo) {
      const dx = wd(sim.ufo.x - sim.x, AB_W);
      const dy = wd(sim.ufo.y - sim.y, AB_H);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (!best || d < best.d + 80) best = { x: dx, y: dy, vx: sim.ufo.vx, vy: 0, d };
    }
    let bits = 0;
    if (best) {
      const t = best.d / BULLET_SPEED;
      const err = (rng() - 0.5) * 18;
      const tk = shootAngleIndex(best.x + best.vx * t + err, best.y + best.vy * t - err);
      const d = ((tk - sim.heading + 384) % 256) - 128;
      if (d < -2) bits |= AB_KEY.left;
      else if (d > 2) bits |= AB_KEY.right;
      if (Math.abs(d) <= 5 && best.d < 300) bits |= AB_KEY.fire;
    }
    if (danger) {
      // Thrust if the nose points away from the threat; otherwise hyperspace as a last resort.
      const away = SHOOT_COS[sim.heading]! * danger.dx + SHOOT_SIN[sim.heading]! * danger.dy < 0;
      if (away) bits |= AB_KEY.thrust;
      else if (sim.hyperCd <= 0 && rng() < 0.1) return [3];
    } else if (Math.sqrt(sim.vx * sim.vx + sim.vy * sim.vy) < 20 && rng() < 0.03) {
      bits |= AB_KEY.thrust;
    }
    return bits !== sim.keys || sim.steering ? [0, bits] : null;
  },
});
