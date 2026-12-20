import { detSin, unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { shootClamp, shootFilter, shootRandInt } from './shooting-common.js';

export interface AlienAttackConfig extends TickConfigBase {
  startLives: number;
  cannonSpeed: number;
  fireCooldownMs: number;
  marchSpeedPct: number;
  alienFireMs: number;
  diveEveryMs: number;
  bunkersEnabled: boolean;
  ufoEnabled: boolean;
}

/** a=0 move cannon toward x, a=1 trigger down, a=2 trigger up. */
export const ALIEN_ATTACK_ACT = { moveTo: 0, fireOn: 1, fireOff: 2 } as const;

export const AA_W = 480;
export const AA_H = 640;
export const AA_COLS = 8;
export const AA_ROWS = 5;
export const AA_SPACE_X = 44;
export const AA_SPACE_Y = 36;
export const AA_ALIEN_W = 30;
export const AA_ALIEN_H = 22;
export const AA_CANNON_Y = 604;
export const AA_CANNON_W = 36;
export const AA_BUNKER_Y = 500;
export const AA_BUNKER_CW = 4;
export const AA_BUNKER_COLS = 12;
export const AA_BUNKER_ROWS = 8;
export const AA_UFO_Y = 44;
const INVADE_Y = 566;
const PLAYER_SHOT_SPEED = 560;
const MAX_ALIEN_SHOTS = 12;

export interface AlienAttackAlien {
  id: number;
  col: number;
  row: number;
  /** 0 = squid (top row), 1 = crab drone, 2 = blob. */
  type: number;
  alive: boolean;
  /** 0 formation, 1 diving, 2 returning to its slot. */
  mode: 0 | 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  fired: boolean;
}

export interface AlienAttackShot {
  x: number;
  y: number;
  vy: number;
  vx: number;
  /** 0 plain, 1 fast zig-zag. */
  kind: number;
  live: boolean;
}

export interface AlienAttackBunker {
  x: number;
  cells: Uint8Array;
}

export interface AlienAttackUfo {
  x: number;
  vx: number;
  value: number;
}

const TYPE_PTS = [30, 20, 10];

function makeBunker(x: number): AlienAttackBunker {
  const cells = new Uint8Array(AA_BUNKER_COLS * AA_BUNKER_ROWS);
  for (let r = 0; r < AA_BUNKER_ROWS; r += 1) {
    for (let c = 0; c < AA_BUNKER_COLS; c += 1) {
      let solid = 1;
      // Rounded top corners
      if (r === 0 && (c < 2 || c > AA_BUNKER_COLS - 3)) solid = 0;
      if (r === 1 && (c === 0 || c === AA_BUNKER_COLS - 1)) solid = 0;
      // Arch at the bottom centre
      if (r >= AA_BUNKER_ROWS - 3 && c >= 4 && c <= AA_BUNKER_COLS - 5) solid = 0;
      if (r === AA_BUNKER_ROWS - 4 && c >= 5 && c <= AA_BUNKER_COLS - 6) solid = 0;
      cells[r * AA_BUNKER_COLS + c] = solid;
    }
  }
  return { x, cells };
}

/** Fixed-cannon invaders shooter with destructible bunkers, diving attackers and a bonus saucer. */
export class AlienAttackSim extends TickSimBase {
  cannonX = AA_W / 2;
  targetX = AA_W / 2;
  firing = false;
  lives: number;
  invulnMs = 1200;
  wave = 0;
  aliens: AlienAttackAlien[] = [];
  shots: AlienAttackShot[] = [];
  alienShots: AlienAttackShot[] = [];
  bunkers: AlienAttackBunker[] = [];
  ufo: AlienAttackUfo | null = null;
  /** Formation origin (top-left slot centre) and march state. */
  ox = 0;
  oy = 0;
  dir = 1;
  marchSpeed = 0;
  /** Animation frame toggled on every march step (cosmetic, deterministic). */
  frame = 0;
  waveBreakMs = 0;
  kills = 0;
  shotsFired = 0;
  hits = 0;
  ufoHits = 0;
  streak = 0;
  bestStreak = 0;
  invaded = false;
  private fireCd = 0;
  private alienFireCd = 1500;
  private diveCd: number;
  private ufoCd: number;
  private frameAcc = 0;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: AlienAttackConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:alien-attack`);
    this.lives = cfg.startLives;
    this.diveCd = cfg.diveEveryMs;
    this.ufoCd = shootRandInt(this.rng, 9000, 16000);
    if (cfg.bunkersEnabled) for (let i = 0; i < 4; i += 1) this.bunkers.push(makeBunker(42 + i * 116));
    this.startWave();
  }

  get alive(): number {
    let n = 0;
    for (const a of this.aliens) if (a.alive) n += 1;
    return n;
  }

  private startWave(): void {
    this.wave += 1;
    this.aliens = [];
    // Seeded horizontal offset so every round starts differently.
    this.ox = 40 + Math.floor(this.rng() * 60);
    this.oy = 96 + Math.min(5, this.wave - 1) * 14;
    this.dir = this.rng() < 0.5 ? 1 : -1;
    for (let r = 0; r < AA_ROWS; r += 1) {
      for (let c = 0; c < AA_COLS; c += 1) {
        const type = r === 0 ? 0 : r <= 2 ? 1 : 2;
        this.aliens.push({
          id: this.nextId++,
          col: c,
          row: r,
          type,
          alive: true,
          mode: 0,
          x: this.ox + c * AA_SPACE_X,
          y: this.oy + r * AA_SPACE_Y,
          vx: 0,
          vy: 0,
          phase: 0,
          fired: false,
        });
      }
    }
    this.alienShots.length = 0;
    this.emit('wave', AA_W / 2, 300, this.wave, `WAVE ${this.wave}`);
  }

  input(a: number, x: number): void {
    if (this.over) return;
    if (a === 0) this.targetX = shootClamp(x, AA_CANNON_W / 2, AA_W - AA_CANNON_W / 2);
    else if (a === 1) this.firing = true;
    else if (a === 2) this.firing = false;
  }

  private slotX(a: AlienAttackAlien): number {
    return this.ox + a.col * AA_SPACE_X;
  }

  private slotY(a: AlienAttackAlien): number {
    return this.oy + a.row * AA_SPACE_Y;
  }

  /** Erode bunker cells around (x,y); returns true if a solid cell was hit. */
  private hitBunker(x: number, y: number, fromAbove: boolean): boolean {
    if (y < AA_BUNKER_Y || y >= AA_BUNKER_Y + AA_BUNKER_ROWS * AA_BUNKER_CW) return false;
    for (const b of this.bunkers) {
      if (x < b.x || x >= b.x + AA_BUNKER_COLS * AA_BUNKER_CW) continue;
      const c = Math.floor((x - b.x) / AA_BUNKER_CW);
      const r = Math.floor((y - AA_BUNKER_Y) / AA_BUNKER_CW);
      if (!b.cells[r * AA_BUNKER_COLS + c]) return false;
      // Crater digs one extra cell deeper in the direction of travel.
      const deep = r + (fromAbove ? 2 : -2);
      if (deep >= 0 && deep < AA_BUNKER_ROWS) b.cells[deep * AA_BUNKER_COLS + c] = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || rr >= AA_BUNKER_ROWS || cc < 0 || cc >= AA_BUNKER_COLS) continue;
          // Diamond-ish crater: skip two corners pseudo-randomly for a ragged edge.
          if (dr !== 0 && dc !== 0 && this.rng() < 0.5) continue;
          b.cells[rr * AA_BUNKER_COLS + cc] = 0;
        }
      }
      this.emit('bunker', x, y);
      return true;
    }
    return false;
  }

  private scoreKill(a: AlienAttackAlien): void {
    const base = TYPE_PTS[a.type]! * (a.mode === 1 ? 2 : 1) + (this.wave - 1) * 2;
    this.streak += 1;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;
    const bonus = this.streak >= 10 ? Math.floor(base / 2) : 0;
    const pts = base + bonus;
    this.score += pts;
    this.kills += 1;
    this.emit('kill', a.x, a.y, a.type, `+${pts}`);
  }

  private loseLife(x: number): void {
    if (this.invulnMs > 0) return;
    this.lives -= 1;
    this.streak = 0;
    this.invulnMs = 2000;
    this.emit('hit', x, AA_CANNON_Y, this.lives);
    if (this.lives <= 0) {
      this.emit('dead', x, AA_CANNON_Y);
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.invulnMs > 0) this.invulnMs -= ms;

    // Cannon
    const maxMove = this.cfg.cannonSpeed * dt;
    const d = this.targetX - this.cannonX;
    this.cannonX += Math.abs(d) <= maxMove ? d : Math.sign(d) * maxMove;
    if (this.fireCd > 0) this.fireCd -= ms;
    if (this.firing && this.fireCd <= 0 && this.shots.length < 2 && this.waveBreakMs <= 0) {
      this.shots.push({ x: this.cannonX, y: AA_CANNON_Y - 14, vx: 0, vy: -PLAYER_SHOT_SPEED, kind: 0, live: true });
      this.fireCd = this.cfg.fireCooldownMs;
      this.shotsFired += 1;
      this.emit('shoot', this.cannonX, AA_CANNON_Y - 14);
    }

    if (this.waveBreakMs > 0) {
      this.waveBreakMs -= ms;
      if (this.waveBreakMs <= 0) this.startWave();
      this.moveShots(dt);
      return;
    }

    // Formation march — faster as the formation thins out.
    const alive = this.alive;
    this.marchSpeed = (20 + (AA_ROWS * AA_COLS - alive) * 1.7 + this.wave * 5) * (this.cfg.marchSpeedPct / 100);
    this.ox += this.dir * this.marchSpeed * dt;
    let minC = AA_COLS;
    let maxC = -1;
    let maxRowY = -1;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      if (a.col < minC) minC = a.col;
      if (a.col > maxC) maxC = a.col;
      if (a.mode === 0) maxRowY = Math.max(maxRowY, this.slotY(a));
    }
    const left = this.ox + minC * AA_SPACE_X - AA_ALIEN_W / 2;
    const right = this.ox + maxC * AA_SPACE_X + AA_ALIEN_W / 2;
    if ((this.dir > 0 && right >= AA_W - 8) || (this.dir < 0 && left <= 8)) {
      this.dir = -this.dir;
      this.oy += 14;
      this.emit('step', AA_W / 2, this.oy);
    }
    this.frameAcc += this.marchSpeed * dt;
    if (this.frameAcc >= 10) {
      this.frameAcc = 0;
      this.frame ^= 1;
    }

    // Aliens
    for (const a of this.aliens) {
      if (!a.alive) continue;
      if (a.mode === 0) {
        a.x = this.slotX(a);
        a.y = this.slotY(a);
        // Formation aliens grind through bunkers they touch.
        if (a.y + AA_ALIEN_H / 2 >= AA_BUNKER_Y) {
          for (let dx = -12; dx <= 12; dx += 4) this.hitBunker(a.x + dx, a.y + AA_ALIEN_H / 2 - 2, true);
        }
      } else if (a.mode === 1) {
        a.phase += dt * 3;
        a.x += a.vx * dt + detSin(a.phase) * 120 * dt;
        a.y += a.vy * dt;
        a.x = shootClamp(a.x, 14, AA_W - 14);
        if (!a.fired && a.y > 260) {
          a.fired = true;
          this.alienFire(a.x, a.y + 10, true);
        }
        if (this.invulnMs <= 0 && Math.abs(a.x - this.cannonX) < 24 && Math.abs(a.y - AA_CANNON_Y) < 18) {
          a.alive = false;
          this.emit('crash', a.x, a.y);
          this.loseLife(a.x);
        }
        if (a.y > AA_H + 30) {
          a.mode = 2;
          a.y = -30;
        }
      } else {
        const tx = this.slotX(a);
        const ty = this.slotY(a);
        const u = unitVector(tx - a.x, ty - a.y);
        const step = 200 * dt;
        if (Math.abs(tx - a.x) + Math.abs(ty - a.y) <= step * 1.5) {
          a.mode = 0;
          a.x = tx;
          a.y = ty;
        } else {
          a.x += u.x * step;
          a.y += u.y * step;
        }
      }
    }
    if (maxRowY + AA_ALIEN_H / 2 >= INVADE_Y && !this.invaded) {
      this.invaded = true;
      this.emit('invaded', AA_W / 2, INVADE_Y);
      this.end();
      return;
    }

    // Alien fire
    this.alienFireCd -= ms;
    if (this.alienFireCd <= 0) {
      this.alienFireCd = Math.max(380, this.cfg.alienFireMs - this.wave * 70) * (0.6 + this.rng() * 0.8);
      const bottoms = this.bottomShooters();
      if (bottoms.length > 0) {
        const s = bottoms[Math.floor(this.rng() * bottoms.length)]!;
        this.alienFire(s.x, s.y + AA_ALIEN_H / 2, false);
      }
    }

    // Divers
    this.diveCd -= ms;
    if (this.diveCd <= 0) {
      this.diveCd = Math.max(2200, this.cfg.diveEveryMs - this.wave * 350) * (0.7 + this.rng() * 0.6);
      const cand = this.aliens.filter((a) => a.alive && a.mode === 0);
      if (cand.length > 4) {
        const a = cand[Math.floor(this.rng() * cand.length)]!;
        a.mode = 1;
        a.fired = false;
        a.phase = this.rng() * 6;
        const aim = unitVector(this.cannonX - a.x, AA_CANNON_Y - a.y);
        const sp = 150 + this.wave * 12;
        a.vx = aim.x * sp * 0.5;
        a.vy = Math.max(0.6, aim.y) * sp;
        this.emit('dive', a.x, a.y, a.type);
      }
    }

    // UFO
    if (this.cfg.ufoEnabled) {
      if (this.ufo) {
        this.ufo.x += this.ufo.vx * dt;
        if (this.ufo.x < -40 || this.ufo.x > AA_W + 40) this.ufo = null;
      } else {
        this.ufoCd -= ms;
        if (this.ufoCd <= 0) {
          this.ufoCd = shootRandInt(this.rng, 14000, 22000);
          const fromLeft = this.rng() < 0.5;
          const values = [50, 100, 150, 200, 300];
          this.ufo = { x: fromLeft ? -30 : AA_W + 30, vx: fromLeft ? 95 : -95, value: values[Math.floor(this.rng() * values.length)]! };
          this.emit('ufo', this.ufo.x, AA_UFO_Y);
        }
      }
    }

    this.moveShots(dt);

    if (this.alive === 0) {
      const bonus = 250 * this.wave + this.lives * 50;
      this.score += bonus;
      this.emit('cleared', AA_W / 2, 300, bonus, `WAVE CLEAR +${bonus}`);
      this.waveBreakMs = 1600;
      this.alienShots.length = 0;
    }
  }

  private bottomShooters(): AlienAttackAlien[] {
    const out: AlienAttackAlien[] = [];
    for (let c = 0; c < AA_COLS; c += 1) {
      let best: AlienAttackAlien | null = null;
      for (const a of this.aliens) if (a.alive && a.mode === 0 && a.col === c && (!best || a.row > best.row)) best = a;
      if (best) out.push(best);
    }
    return out;
  }

  private alienFire(x: number, y: number, aimed: boolean): void {
    const cap = Math.min(MAX_ALIEN_SHOTS, 3 + this.wave);
    if (this.alienShots.length >= cap) return;
    const fast = !aimed && this.rng() < Math.min(0.45, 0.1 + this.wave * 0.06);
    let vx = 0;
    if (aimed) {
      const u = unitVector(this.cannonX - x, AA_CANNON_Y - y);
      vx = u.x * 80;
    }
    this.alienShots.push({ x, y, vx, vy: fast ? 230 + this.wave * 10 : 150 + this.wave * 10, kind: fast ? 1 : 0, live: true });
    this.emit('afire', x, y, fast ? 1 : 0);
  }

  private moveShots(dt: number): void {
    for (const s of this.shots) {
      if (!s.live) continue;
      s.y += s.vy * dt;
      if (s.y < 20) {
        s.live = false;
        this.streak = 0;
        continue;
      }
      if (this.hitBunker(s.x, s.y, false)) {
        s.live = false;
        continue;
      }
      if (this.ufo && Math.abs(s.x - this.ufo.x) < 22 && Math.abs(s.y - AA_UFO_Y) < 11) {
        s.live = false;
        this.hits += 1;
        this.ufoHits += 1;
        this.score += this.ufo.value;
        this.emit('ufoHit', this.ufo.x, AA_UFO_Y, this.ufo.value, `+${this.ufo.value}`);
        this.ufo = null;
        continue;
      }
      for (const a of this.aliens) {
        if (!a.alive) continue;
        if (Math.abs(s.x - a.x) <= AA_ALIEN_W / 2 && Math.abs(s.y - a.y) <= AA_ALIEN_H / 2 + 4) {
          a.alive = false;
          s.live = false;
          this.hits += 1;
          this.scoreKill(a);
          break;
        }
      }
      if (!s.live) continue;
      // Player shots can cancel alien shots.
      for (const e of this.alienShots) {
        if (e.live && Math.abs(e.x - s.x) < 5 && Math.abs(e.y - s.y) < 10) {
          e.live = false;
          s.live = false;
          this.score += 5;
          this.emit('cancel', s.x, s.y);
          break;
        }
      }
    }
    for (const e of this.alienShots) {
      if (!e.live) continue;
      e.y += e.vy * dt;
      e.x += e.vx * dt;
      if (e.kind === 1) e.x += detSin(e.y / 14) * 40 * dt;
      if (e.y > AA_H + 10) {
        e.live = false;
        continue;
      }
      if (this.hitBunker(e.x, e.y, true)) {
        e.live = false;
        continue;
      }
      if (Math.abs(e.x - this.cannonX) < AA_CANNON_W / 2 && e.y > AA_CANNON_Y - 10 && e.y < AA_CANNON_Y + 10) {
        e.live = false;
        if (this.invulnMs <= 0) this.loseLife(e.x);
      }
    }
    shootFilter(this.shots, (s) => s.live);
    shootFilter(this.alienShots, (s) => s.live);
  }

  protected override onTimeUp(): void {
    const bonus = this.lives * 150;
    if (bonus > 0) {
      this.score += bonus;
      this.emit('cleared', AA_W / 2, 300, bonus, `LIVES BONUS +${bonus}`);
    }
  }

  summary(): Record<string, unknown> {
    return {
      wave: this.wave,
      kills: this.kills,
      lives: this.lives,
      ufos: this.ufoHits,
      bestStreak: this.bestStreak,
      accuracyPct: this.shotsFired > 0 ? Math.round((this.hits / this.shotsFired) * 100) : 0,
      invaded: this.invaded,
    };
  }
}

export const ALIEN_ATTACK = defineTickGame<AlienAttackConfig, AlienAttackSim>({
  meta: {
    id: 'alien-attack',
    name: 'Alien Attack',
    category: 'shooting',
    description:
      'Hold the line from your ground cannon. A marching alien formation creeps lower, divers swoop down and a bonus saucer streaks past — hide behind crumbling bunkers and clear every wave.',
    instructions:
      'Drag (or use the arrow keys) to slide the cannon; hold to fire (Space on keyboard). Only two of your shots can be in the air at once, so make them count. The formation speeds up as it thins out and drops a row whenever it hits a wall; divers break away and swoop at you for double points. Bunkers absorb fire from both sides and wear away. Hit the saucer for a bonus. You lose a life when hit; the round ends when the timer runs out, all lives are gone, or the aliens reach the ground.',
    controls: 'Drag to move · hold to fire · Arrow keys/A-D to move, Space to fire.',
    displayOrder: 3,
    engineVersion: '1.0.0',
    width: AA_W,
    height: AA_H,
    inputBounds: { aMax: 2, xMax: AA_W, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [4729, 5157, 5528, 6124],
    params: {
      startLives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
      cannonSpeed: { kind: 'int', min: 150, max: 450, def: 280, label: 'Cannon speed (px/s)' },
      fireCooldownMs: { kind: 'int', min: 150, max: 700, def: 300, label: 'Fire cooldown (ms)' },
      marchSpeedPct: { kind: 'int', min: 50, max: 200, def: 100, label: 'Formation speed (%)' },
      alienFireMs: { kind: 'int', min: 400, max: 2500, def: 1300, label: 'Alien fire interval (ms)' },
      diveEveryMs: { kind: 'int', min: 2000, max: 12000, def: 5500, label: 'Dive attack interval (ms)' },
      bunkersEnabled: { kind: 'bool', def: true, label: 'Bunkers' },
      ufoEnabled: { kind: 'bool', def: true, label: 'Bonus saucer' },
    },
  },
  create: (seed, cfg) => new AlienAttackSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only.
    if (sim.elapsedMs % 100 !== 0) return null; // <= 10 inputs/s
    const cx = sim.cannonX;
    const danger = (x: number, horizon: number): boolean => {
      for (const e of sim.alienShots) {
        const t = (AA_CANNON_Y - e.y) / e.vy;
        if (t > -0.05 && t < horizon && Math.abs(e.x + e.vx * t - x) < 24 + (e.kind === 1 ? 6 : 0)) return true;
      }
      for (const a of sim.aliens) {
        if (a.alive && a.mode === 1 && a.y > 380 && Math.abs(a.x - x) < 36) return true;
      }
      return false;
    };
    // 1. Dodge: find the nearest safe spot when something is about to land on the cannon.
    if (danger(cx, 0.75)) {
      for (let off = 24; off <= 216; off += 24) {
        for (const s of rng() < 0.5 ? [-1, 1] : [1, -1]) {
          const x = cx + s * off;
          if (x < 20 || x > AA_W - 20) continue;
          if (!danger(x, 0.4 + off / 280)) {
            const tx = Math.round(x);
            return Math.abs(tx - sim.targetX) > 4 ? [0, tx] : null;
          }
        }
      }
    }
    // 2. Pick a target: low divers first, then the lowest formation alien near us; UFO when free.
    let best: AlienAttackAlien | null = null;
    let bestCost = Infinity;
    for (const a of sim.aliens) {
      if (!a.alive || a.mode === 2) continue;
      const cost = Math.abs(a.x - cx) + (AA_CANNON_Y - a.y) * 0.35 - (a.mode === 1 ? 120 : 0);
      if (cost < bestCost) {
        bestCost = cost;
        best = a;
      }
    }
    let aimX: number | null = null;
    if (sim.ufo && Math.abs(sim.ufo.x - cx) < 160 && rng() < 0.85) {
      const t = (AA_CANNON_Y - AA_UFO_Y) / PLAYER_SHOT_SPEED;
      aimX = sim.ufo.x + sim.ufo.vx * t;
    } else if (best) {
      const t = (AA_CANNON_Y - best.y) / PLAYER_SHOT_SPEED;
      aimX = best.mode === 0 ? best.x + sim.dir * sim.marchSpeed * t : best.x + best.vx * t;
    }
    if (aimX === null) return sim.firing ? [2] : null;
    const err = (rng() - 0.5) * 14;
    const want = Math.round(shootClamp(aimX + err, 20, AA_W - 20));
    const aligned = Math.abs(aimX - cx) < 9;
    if (aligned && !sim.firing) return [1];
    if (!aligned && sim.firing && rng() < 0.6) return [2];
    if (Math.abs(want - sim.targetX) > 5 && !danger(want, 0.9)) return [0, want];
    return null;
  },
});
