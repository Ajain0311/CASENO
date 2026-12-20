import { detSin, unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { shootClamp, shootFilter, shootRandInt } from './shooting-common.js';

export interface SubmarineBattleConfig extends TickConfigBase {
  hull: number;
  shipSpeed: number;
  sinkSpeed: number;
  blastRadius: number;
  maxCharges: number;
  reloadMs: number;
  enemyFirePct: number;
}

/** a=0 drop a depth charge aimed at (x,y); a=1 steer the ship toward x. */
export const SUBMARINE_BATTLE_ACT = { drop: 0, steer: 1 } as const;

export const SB_W = 640;
export const SB_H = 400;
export const SB_SURFACE = 96;
export const SB_SHIP_W = 74;
/** Max horizontal throw of a charge from the ship. */
export const SB_REACH = 170;
const AIR_TIME = 0.45;
const GRAV = 740;

export interface SubmarineBattleSubKind {
  rx: number;
  ry: number;
  speed: number;
  hp: number;
  pts: number;
  minY: number;
  maxY: number;
}

/** 0 scout, 1 hunter (torpedoes), 2 mine-layer, 3 cruiser (deep, twin torpedoes). */
export const SB_SUBS: readonly SubmarineBattleSubKind[] = [
  { rx: 24, ry: 8, speed: 105, hp: 1, pts: 80, minY: 140, maxY: 230 },
  { rx: 28, ry: 9, speed: 65, hp: 1, pts: 150, minY: 170, maxY: 300 },
  { rx: 30, ry: 10, speed: 48, hp: 2, pts: 200, minY: 200, maxY: 330 },
  { rx: 42, ry: 13, speed: 34, hp: 3, pts: 400, minY: 290, maxY: 360 },
];

export interface SubmarineBattleSub {
  id: number;
  kind: number;
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  hp: number;
  fireCd: number;
  flash: number;
}

export interface SubmarineBattleCharge {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  sinking: boolean;
  live: boolean;
}

export interface SubmarineBattleBlast {
  x: number;
  y: number;
  r: number;
  age: number;
  chain: number;
}

export interface SubmarineBattleShot {
  /** 0 torpedo, 1 mine. */
  kind: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  floatMs: number;
  phase: number;
  live: boolean;
}

/** Surface destroyer vs. a seeded submarine fleet: lob charges to a depth, dodge what rises. */
export class SubmarineBattleSim extends TickSimBase {
  shipX = SB_W / 2;
  targetX = SB_W / 2;
  hull: number;
  invulnMs = 0;
  subs: SubmarineBattleSub[] = [];
  charges: SubmarineBattleCharge[] = [];
  blasts: SubmarineBattleBlast[] = [];
  shots: SubmarineBattleShot[] = [];
  kills = 0;
  dropped = 0;
  bestChain = 0;
  torpedoesStopped = 0;
  sunk = false;
  reloadLeft = 0;
  private spawnCd = 800;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: SubmarineBattleConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:submarine-battle`);
    this.hull = cfg.hull;
  }

  get hullMax(): number {
    return this.cfg.hull;
  }

  get chargesInWater(): number {
    let n = 0;
    for (const c of this.charges) if (c.live) n += 1;
    return n;
  }

  get canDrop(): boolean {
    return this.reloadLeft <= 0 && this.chargesInWater < this.cfg.maxCharges;
  }

  /** Landing x of a charge thrown toward x from the current ship position (read-only). */
  throwX(x: number): number {
    return shootClamp(x, this.shipX - SB_REACH, this.shipX + SB_REACH);
  }

  /** Seconds from release until a charge set to depth y detonates (read-only). */
  fuseTime(y: number): number {
    return AIR_TIME + (shootClamp(y, SB_SURFACE + 16, SB_H - 14) - SB_SURFACE) / this.cfg.sinkSpeed;
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 1) {
      this.targetX = shootClamp(x, SB_SHIP_W / 2, SB_W - SB_SHIP_W / 2);
      return;
    }
    if (a !== 0 || y <= SB_SURFACE + 4 || !this.canDrop) return;
    const lx = this.throwX(x);
    const sx = this.shipX;
    const sy = SB_SURFACE - 14;
    // Ballistic lob that reaches the water at lx after AIR_TIME seconds.
    const vx = (lx - sx) / AIR_TIME;
    const vy = (14 - 0.5 * GRAV * AIR_TIME * AIR_TIME) / AIR_TIME;
    this.charges.push({ id: this.nextId++, x: sx, y: sy, vx, vy, targetY: shootClamp(y, SB_SURFACE + 16, SB_H - 14), sinking: false, live: true });
    this.reloadLeft = this.cfg.reloadMs;
    this.dropped += 1;
    this.emit('drop', sx, sy);
  }

  private spawnSub(): void {
    if (this.subs.length >= 7) return;
    const t = this.elapsedMs / 1000;
    const r = this.rng() * 100;
    let kind = 0;
    if (t > 50 && r < 14) kind = 3;
    else if (t > 20 && r < 38) kind = 2;
    else if (r < 66) kind = 1;
    const k = SB_SUBS[kind]!;
    const dir: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
    const speed = k.speed * (0.85 + this.rng() * 0.3) * (1 + t / 300);
    this.subs.push({
      id: this.nextId++,
      kind,
      x: dir > 0 ? -k.rx - 6 : SB_W + k.rx + 6,
      y: k.minY + Math.floor(this.rng() * (k.maxY - k.minY)),
      dir,
      speed,
      hp: k.hp,
      fireCd: shootRandInt(this.rng, 1400, 2600),
      flash: 0,
    });
  }

  private explode(x: number, y: number, r: number, chain: number): void {
    this.blasts.push({ x, y, r, age: 0, chain });
    this.emit('blast', x, y, chain);
    let killsHere = 0;
    for (const s of this.subs) {
      if (s.hp <= 0) continue;
      const k = SB_SUBS[s.kind]!;
      const dx = (s.x - x) / (r + k.rx * 0.7);
      const dy = (s.y - y) / (r + k.ry);
      if (dx * dx + dy * dy > 1) continue;
      s.hp -= 1;
      s.flash = 150;
      if (s.hp > 0) {
        this.score += 20;
        this.emit('dent', s.x, s.y, s.hp, '+20');
        continue;
      }
      killsHere += 1;
      this.kills += 1;
      const depthMul = 100 + Math.floor((s.y - SB_SURFACE) / 3);
      const pts = Math.floor((k.pts * depthMul * (chain + 1)) / 100);
      this.score += pts;
      if (chain + 1 > this.bestChain) this.bestChain = chain + 1;
      this.emit('sunkSub', s.x, s.y, s.kind, chain > 0 ? `CHAIN x${chain + 1} +${pts}` : `+${pts}`);
    }
    for (const sh of this.shots) {
      if (!sh.live) continue;
      const dx = sh.x - x;
      const dy = sh.y - y;
      if (dx * dx + dy * dy <= (r + 6) * (r + 6)) {
        sh.live = false;
        this.torpedoesStopped += 1;
        const pts = sh.kind === 0 ? 15 : 25;
        this.score += pts;
        this.emit('defuse', sh.x, sh.y, sh.kind, `+${pts}`);
      }
    }
    // Wrecks go off as secondary blasts (chain reactions), bounded in depth.
    if (killsHere > 0 && chain < 4) {
      for (const s of this.subs) {
        if (s.hp === 0) {
          s.hp = -1;
          this.explode(s.x, s.y, Math.max(26, r * 0.75), chain + 1);
        }
      }
    }
  }

  private damageShip(x: number): void {
    if (this.invulnMs > 0) return;
    this.hull -= 1;
    this.invulnMs = 900;
    this.emit('shipHit', x, SB_SURFACE - 6, this.hull);
    if (this.hull <= 0) {
      this.sunk = true;
      this.emit('shipSunk', this.shipX, SB_SURFACE);
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.invulnMs > 0) this.invulnMs -= ms;
    if (this.reloadLeft > 0) this.reloadLeft -= ms;

    // Ship
    const d = this.targetX - this.shipX;
    const step = this.cfg.shipSpeed * dt;
    this.shipX += Math.abs(d) <= step ? d : Math.sign(d) * step;

    // Spawning
    this.spawnCd -= ms;
    if (this.spawnCd <= 0) {
      this.spawnSub();
      this.spawnCd = Math.max(900, 2500 - this.elapsedMs / 60) * (0.6 + this.rng() * 0.8);
    }

    // Subs
    const fireK = this.cfg.enemyFirePct / 100;
    for (const s of this.subs) {
      if (s.hp <= 0) continue;
      if (s.flash > 0) s.flash -= ms;
      s.x += s.dir * s.speed * dt;
      if (s.kind === 0) continue;
      s.fireCd -= ms * fireK;
      if (s.fireCd > 0 || s.x < 20 || s.x > SB_W - 20) continue;
      if (s.kind === 2) {
        s.fireCd = shootRandInt(this.rng, 2600, 3800);
        this.shots.push({ kind: 1, x: s.x, y: s.y - 10, vx: 0, vy: -30, floatMs: 4500, phase: this.rng() * 6, live: true });
        this.emit('mine', s.x, s.y);
      } else {
        s.fireCd = s.kind === 3 ? shootRandInt(this.rng, 2600, 3400) : shootRandInt(this.rng, 2800, 4200);
        const sp = 100 + this.elapsedMs / 4000;
        const aims = s.kind === 3 ? [-40, 40] : [0];
        for (const off of aims) {
          // Torpedoes lead the ship a little, with seeded spread.
          const tx = this.shipX + (this.targetX - this.shipX) * 0.3 + off + (this.rng() - 0.5) * 50;
          const u = unitVector(tx - s.x, SB_SURFACE - s.y);
          this.shots.push({ kind: 0, x: s.x, y: s.y - 8, vx: u.x * sp, vy: u.y * sp, floatMs: 0, phase: 0, live: true });
        }
        this.emit('torpedo', s.x, s.y);
      }
    }

    // Charges
    for (const c of this.charges) {
      if (!c.live) continue;
      if (!c.sinking) {
        c.vy += GRAV * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y >= SB_SURFACE) {
          c.y = SB_SURFACE;
          c.sinking = true;
          this.emit('splash', c.x, SB_SURFACE);
        }
      } else {
        c.y += this.cfg.sinkSpeed * dt;
        if (c.y >= c.targetY) {
          c.live = false;
          this.explode(c.x, c.targetY, this.cfg.blastRadius, 0);
        }
      }
    }

    // Torpedoes and mines
    for (const sh of this.shots) {
      if (!sh.live) continue;
      if (sh.kind === 0) {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        if (sh.y <= SB_SURFACE + 2) {
          sh.live = false;
          if (Math.abs(sh.x - this.shipX) < SB_SHIP_W / 2) this.damageShip(sh.x);
          else this.emit('fizz', sh.x, SB_SURFACE);
        }
      } else {
        sh.phase += dt * 2;
        if (sh.y > SB_SURFACE + 4) {
          sh.y += sh.vy * dt;
          sh.x += detSin(sh.phase) * 14 * dt;
        } else {
          sh.y = SB_SURFACE + 2;
          sh.floatMs -= ms;
          if (sh.floatMs <= 0) sh.live = false;
        }
        if (sh.y <= SB_SURFACE + 8 && Math.abs(sh.x - this.shipX) < SB_SHIP_W / 2 + 4) {
          sh.live = false;
          this.damageShip(sh.x);
        }
      }
      if (sh.x < -20 || sh.x > SB_W + 20) sh.live = false;
    }

    for (const b of this.blasts) b.age += ms;
    shootFilter(this.blasts, (b) => b.age < 450);
    shootFilter(this.charges, (c) => c.live);
    shootFilter(this.shots, (s) => s.live);
    shootFilter(this.subs, (s) => s.hp > 0 && s.x > -80 && s.x < SB_W + 80);
  }

  protected override onTimeUp(): void {
    const bonus = this.hull * 120;
    if (bonus > 0) {
      this.score += bonus;
      this.emit('bonus', SB_W / 2, 50, bonus, `HULL BONUS +${bonus}`);
    }
  }

  summary(): Record<string, unknown> {
    return {
      kills: this.kills,
      charges: this.dropped,
      bestChain: this.bestChain,
      stopped: this.torpedoesStopped,
      hull: this.hull,
      sunk: this.sunk,
    };
  }
}

export const SUBMARINE_BATTLE = defineTickGame<SubmarineBattleConfig, SubmarineBattleSim>({
  meta: {
    id: 'submarine-battle',
    name: 'Submarine Battle',
    category: 'shooting',
    description:
      'Command a destroyer on the surface. Lob depth charges to the exact depth you tap, chain wreck explosions through the fleet, and steer clear of rising torpedoes and mines.',
    instructions:
      'Tap underwater to throw a depth charge: it lands as close as the ship can throw and sinks to the depth you tapped, then explodes. Drag along the sky (or use Left/Right) to steer the ship. Keyboard: Up/Down set the depth marker, Space drops under the ship, Z/X throw left/right. Deeper kills score more, sunk subs explode and can chain into others for a multiplier. Hunters fire torpedoes, mine-layers release mines that rise and float — your blasts destroy both. The round ends when the timer runs out or the hull is lost; remaining hull adds a bonus.',
    controls: 'Tap water to drop · drag the sky to steer · Arrows steer/depth, Space drop, Z/X throw.',
    displayOrder: 8,
    engineVersion: '1.0.0',
    width: SB_W,
    height: SB_H,
    inputBounds: { aMax: 1, xMax: SB_W, yMax: SB_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [28328, 30940, 31522, 32274],
    params: {
      hull: { kind: 'int', min: 1, max: 10, def: 5, label: 'Hull strength' },
      shipSpeed: { kind: 'int', min: 60, max: 300, def: 150, label: 'Ship speed (px/s)' },
      sinkSpeed: { kind: 'int', min: 60, max: 300, def: 130, label: 'Charge sink speed (px/s)' },
      blastRadius: { kind: 'int', min: 20, max: 80, def: 42, label: 'Blast radius (px)' },
      maxCharges: { kind: 'int', min: 1, max: 6, def: 3, label: 'Charges in the water at once' },
      reloadMs: { kind: 'int', min: 150, max: 2000, def: 450, label: 'Rack reload (ms)' },
      enemyFirePct: { kind: 'int', min: 25, max: 250, def: 100, label: 'Enemy fire rate (%)' },
    },
  },
  create: (seed, cfg) => new SubmarineBattleSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only; acts every 100 ms.
    if (sim.elapsedMs % 100 !== 0) return null;
    // 1. Dodge: torpedoes/mines about to reach the ship.
    for (const sh of sim.shots) {
      const t = sh.kind === 0 ? (sh.y - SB_SURFACE) / Math.max(1, -sh.vy) : sh.y <= SB_SURFACE + 6 ? 0.3 : (sh.y - SB_SURFACE) / 30;
      const hx = sh.x + (sh.kind === 0 ? sh.vx * t : 0);
      if (t < 1.4 && Math.abs(hx - sim.shipX) < SB_SHIP_W / 2 + 18) {
        const away = hx > sim.shipX ? -1 : 1;
        let tx = sim.shipX + away * 110;
        if (tx < 50 || tx > SB_W - 50) tx = sim.shipX - away * 110;
        tx = Math.round(shootClamp(tx, 40, SB_W - 40));
        if (Math.abs(tx - sim.targetX) > 20) return [1, tx];
        break;
      }
    }
    // 2. Pick the best reachable target.
    let best: { x: number; y: number; v: number } | null = null;
    for (const s of sim.subs) {
      const k = SB_SUBS[s.kind]!;
      const t = sim.fuseTime(s.y);
      const px = s.x + s.dir * s.speed * t;
      if (px < 10 || px > SB_W - 10) continue;
      const reach = Math.abs(px - sim.shipX) <= SB_REACH - 10;
      const v = (k.pts * (1 + (s.y - SB_SURFACE) / 300)) / (k.hp * (reach ? 1 : 3));
      if (!best || v > best.v) best = { x: px, y: s.y, v };
    }
    if (!best) return null;
    if (Math.abs(best.x - sim.shipX) > SB_REACH - 10) {
      const tx = Math.round(shootClamp(best.x, 40, SB_W - 40));
      return Math.abs(tx - sim.targetX) > 24 ? [1, tx] : null;
    }
    if (!sim.canDrop || rng() < 0.45) return null;
    const ex = (rng() - 0.5) * 50;
    const ey = (rng() - 0.5) * 36;
    return [0, Math.round(shootClamp(best.x + ex, 0, SB_W)), Math.round(shootClamp(best.y + ey, SB_SURFACE + 16, SB_H))];
  },
});
