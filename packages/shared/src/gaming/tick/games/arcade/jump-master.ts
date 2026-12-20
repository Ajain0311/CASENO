import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface JumpMasterConfig extends TickConfigBase {
  jumpVelocity: number;
  springVelocity: number;
  steerSpeed: number;
  movingChanceMaxPct: number;
  breakingChanceMaxPct: number;
  springChancePct: number;
  hazardStartHeight: number;
}

export const JUMP_MASTER_W = 360;
export const JUMP_MASTER_H = 600;
export const JUMP_MASTER_GRAVITY = 1300;
export const JUMP_MASTER_PLAT_W = 62;
export const JUMP_MASTER_PLAT_H = 12;
export const JUMP_MASTER_HALF_W = 14;
/** Screen y of height `cam` (the camera's bottom reference). */
export const JUMP_MASTER_FLOOR_Y = 560;
/** Input actions: steer with keys (x: 0 left, 1 none, 2 right) or toward a target screen x. */
export const JUMP_MASTER_ACTION = { keys: 0, target: 1 } as const;

export type JumpMasterPlatformKind = 'normal' | 'moving' | 'breaking' | 'spring';

export interface JumpMasterPlatform {
  id: number;
  x: number;
  h: number;
  kind: JumpMasterPlatformKind;
  vx: number;
  broken: boolean;
}

export interface JumpMasterThing {
  id: number;
  x: number;
  h: number;
  vx: number;
  dead: boolean;
}

/** Vertical jumper: bounce from ledge to ledge, steer sideways, climb as high as you can. */
export class JumpMasterSim extends TickSimBase {
  x = JUMP_MASTER_W / 2;
  h = 0;
  vx = 0;
  vy = 0;
  cam = 0;
  maxH = 0;
  steer = 0;
  targetX = -1;
  fell = false;
  coinsTaken = 0;
  stomps = 0;
  platforms: JumpMasterPlatform[] = [];
  coins: JumpMasterThing[] = [];
  hazards: JumpMasterThing[] = [];
  readonly meter = new ArcadeInputMeter();
  private nextId = 1;
  private topH = 0;
  private bonus = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: JumpMasterConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:jump-master`);
    // a wide starting floor of ledges
    for (let i = 0; i < 6; i += 1) this.platforms.push(this.make(i * 64 + 22, 0, 'normal'));
    this.vy = cfg.jumpVelocity;
    this.generate();
  }

  private make(x: number, h: number, kind: JumpMasterPlatformKind): JumpMasterPlatform {
    return { id: this.nextId++, x, h, kind, vx: 0, broken: false };
  }

  /** 0 → 1 as the climb gets higher (full difficulty at 9000 px). */
  difficulty(): number {
    return Math.min(1, this.maxH / 9000);
  }

  private generate(): void {
    while (this.topH < this.cam + JUMP_MASTER_H + 300) {
      const k = Math.min(1, this.topH / 9000);
      const apex = (this.cfg.jumpVelocity * this.cfg.jumpVelocity) / (2 * JUMP_MASTER_GRAVITY);
      const maxGap = Math.min(apex * 0.82, 70 + 100 * k);
      const gap = Math.round(36 + this.rng() * (maxGap - 36));
      this.topH += gap;
      const x = Math.round(this.rng() * (JUMP_MASTER_W - JUMP_MASTER_PLAT_W));
      const roll = this.rng() * 100;
      let kind: JumpMasterPlatformKind = 'normal';
      if (roll < this.cfg.movingChanceMaxPct * k) kind = 'moving';
      else if (roll < this.cfg.movingChanceMaxPct * k + this.cfg.springChancePct) kind = 'spring';
      const p = this.make(x, this.topH, kind);
      if (kind === 'moving') p.vx = (this.rng() < 0.5 ? -1 : 1) * (50 + 70 * k);
      this.platforms.push(p);
      // decoy breaking ledges never replace the reachable chain
      if (this.rng() * 100 < this.cfg.breakingChanceMaxPct * k) {
        const bx = Math.round(this.rng() * (JUMP_MASTER_W - JUMP_MASTER_PLAT_W));
        if (Math.abs(bx - x) > JUMP_MASTER_PLAT_W) this.platforms.push(this.make(bx, this.topH - Math.round(gap / 2), 'breaking'));
      }
      if (this.rng() < 0.22) this.coins.push({ id: this.nextId++, x: x + JUMP_MASTER_PLAT_W / 2, h: this.topH + 46, vx: 0, dead: false });
      if (this.topH > this.cfg.hazardStartHeight && this.rng() < 0.05 + 0.07 * k) {
        this.hazards.push({
          id: this.nextId++,
          x: Math.round(30 + this.rng() * (JUMP_MASTER_W - 60)),
          h: this.topH + Math.round(gap / 2) + 30,
          vx: (this.rng() < 0.5 ? -1 : 1) * (40 + 50 * k),
          dead: false,
        });
      }
    }
  }

  input(a: number, x: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over) return;
    if (a === JUMP_MASTER_ACTION.keys) {
      this.targetX = -1;
      this.steer = x <= 0 ? -1 : x >= 2 ? 1 : 0;
    } else if (a === JUMP_MASTER_ACTION.target) {
      this.steer = 0;
      this.targetX = Math.max(0, Math.min(JUMP_MASTER_W, x));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    // horizontal
    let want = this.steer * this.cfg.steerSpeed;
    if (this.targetX >= 0) want = Math.max(-this.cfg.steerSpeed, Math.min(this.cfg.steerSpeed, (this.targetX - this.x) * 7));
    this.vx += (want - this.vx) * Math.min(1, dt * 10);
    this.x += this.vx * dt;
    if (this.targetX >= 0) this.x = Math.max(JUMP_MASTER_HALF_W, Math.min(JUMP_MASTER_W - JUMP_MASTER_HALF_W, this.x));
    else if (this.x < -JUMP_MASTER_HALF_W) this.x += JUMP_MASTER_W + 2 * JUMP_MASTER_HALF_W;
    else if (this.x > JUMP_MASTER_W + JUMP_MASTER_HALF_W) this.x -= JUMP_MASTER_W + 2 * JUMP_MASTER_HALF_W;

    for (const p of this.platforms) {
      if (p.kind !== 'moving') continue;
      p.x += p.vx * dt;
      if (p.x < 0) {
        p.x = -p.x;
        p.vx = -p.vx;
      } else if (p.x > JUMP_MASTER_W - JUMP_MASTER_PLAT_W) {
        p.x = 2 * (JUMP_MASTER_W - JUMP_MASTER_PLAT_W) - p.x;
        p.vx = -p.vx;
      }
    }
    for (const z of this.hazards) {
      if (z.dead) continue;
      z.x += z.vx * dt;
      if (z.x < 16 || z.x > JUMP_MASTER_W - 16) {
        z.vx = -z.vx;
        z.x = Math.max(16, Math.min(JUMP_MASTER_W - 16, z.x));
      }
    }

    // vertical
    const prevH = this.h;
    this.vy -= JUMP_MASTER_GRAVITY * dt;
    this.h += this.vy * dt;
    if (this.vy < 0) {
      for (const p of this.platforms) {
        if (p.broken) continue;
        if (this.x + JUMP_MASTER_HALF_W < p.x || this.x - JUMP_MASTER_HALF_W > p.x + JUMP_MASTER_PLAT_W) continue;
        if (prevH >= p.h && this.h <= p.h) {
          if (p.kind === 'breaking') {
            p.broken = true;
            this.emit('break', Math.round(p.x + JUMP_MASTER_PLAT_W / 2), Math.round(p.h));
            continue;
          }
          this.h = p.h;
          this.vy = p.kind === 'spring' ? this.cfg.springVelocity : this.cfg.jumpVelocity;
          this.emit(p.kind === 'spring' ? 'spring' : 'jump', Math.round(this.x), Math.round(p.h), p.id);
          break;
        }
      }
    }

    // coins + hazards
    for (const c of this.coins) {
      if (c.dead) continue;
      const dx = c.x - this.x;
      const dy = c.h - (this.h + 18);
      if (dx * dx + dy * dy < 26 * 26) {
        c.dead = true;
        this.coinsTaken += 1;
        this.bonus += 10;
        this.emit('coin', Math.round(c.x), Math.round(c.h), 10);
      }
    }
    for (const z of this.hazards) {
      if (z.dead) continue;
      const dx = z.x - this.x;
      const dy = z.h - (this.h + 18);
      if (dx * dx + dy * dy > 25 * 25) continue;
      if (this.vy < 0 && this.h + 10 > z.h) {
        z.dead = true;
        this.stomps += 1;
        this.bonus += 25;
        this.vy = this.cfg.jumpVelocity;
        this.emit('stomp', Math.round(z.x), Math.round(z.h), 25);
      } else {
        this.fell = true;
        this.emit('zap', Math.round(this.x), Math.round(this.h));
        this.end();
        return;
      }
    }

    // camera follows upward only
    if (this.h > this.maxH) {
      const before = Math.floor(this.maxH / 1000);
      this.maxH = this.h;
      if (Math.floor(this.maxH / 1000) > before) this.emit('milestone', 0, 0, Math.floor(this.maxH / 1000) * 100);
    }
    this.cam = Math.max(this.cam, this.h - 260);
    this.score = Math.floor(this.maxH / 10) + this.bonus;
    this.generate();
    const cut = this.cam - 140;
    this.platforms = this.platforms.filter((p) => p.h >= cut);
    this.coins = this.coins.filter((c) => c.h >= cut && !c.dead);
    this.hazards = this.hazards.filter((z) => z.h >= cut && !z.dead);

    if (this.h < this.cam - 90) {
      this.fell = true;
      this.emit('fall', Math.round(this.x), Math.round(this.h));
      this.end();
    }
  }

  summary(): Record<string, unknown> {
    return { height: Math.round(this.maxH), coins: this.coinsTaken, stomps: this.stomps };
  }
}

// ---------------- reference bot (verification only) ----------------

function jumpMasterBot(sim: JumpMasterSim, rng: () => number, cfg: JumpMasterConfig): [number, number] | null {
  if (sim.over || sim.elapsedMs % 80 !== 0 || !sim.meter.room(sim.elapsedMs)) return null;
  if (rng() < 0.12) return null;
  const apexH = sim.vy > 0 ? sim.h + (sim.vy * sim.vy) / (2 * JUMP_MASTER_GRAVITY) : sim.h;
  let best: JumpMasterPlatform | null = null;
  let bestScore = -Infinity;
  for (const p of sim.platforms) {
    if (p.broken || p.kind === 'breaking') continue;
    if (p.h > apexH - 8) continue;
    // time until we come down to this ledge
    const disc = sim.vy * sim.vy + 2 * JUMP_MASTER_GRAVITY * (sim.h - p.h);
    if (disc < 0) continue;
    const t = (sim.vy + Math.sqrt(disc)) / JUMP_MASTER_GRAVITY;
    const px = p.x + JUMP_MASTER_PLAT_W / 2 + (p.kind === 'moving' ? p.vx * t * 0.6 : 0);
    const reach = cfg.steerSpeed * 0.8 * t + JUMP_MASTER_PLAT_W / 2;
    if (Math.abs(px - sim.x) > reach) continue;
    let danger = 0;
    for (const z of sim.hazards) if (Math.abs(z.h - p.h) < 90 && Math.abs(z.x - px) < 60) danger += 400;
    const score = p.h * 1 + (p.kind === 'spring' ? 150 : 0) - danger;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  let aimX = best ? best.x + JUMP_MASTER_PLAT_W / 2 : sim.x;
  // dodge spark mines on the way up
  for (const z of sim.hazards) {
    const above = z.h - sim.h;
    if (sim.vy > 0 && above > -10 && above < 170 && Math.abs(z.x - sim.x) < 56) aimX = z.x > sim.x ? z.x - 80 : z.x + 80;
  }
  const x = Math.max(0, Math.min(JUMP_MASTER_W, Math.round((aimX + (rng() - 0.5) * 56) / 6) * 6));
  if (Math.abs(x - sim.targetX) < 6) return null;
  return [JUMP_MASTER_ACTION.target, x];
}

const JUMP_MASTER_CFG = new WeakMap<JumpMasterSim, JumpMasterConfig>();

export const JUMP_MASTER = defineTickGame<JumpMasterConfig, JumpMasterSim>({
  meta: {
    id: 'jump-master',
    name: 'Jump Master',
    category: 'arcade',
    description:
      'A bouncy little climber springs from ledge to ledge on its own — you steer. Ride springs, dodge spark mines (or stomp them), skip the crumbly ledges and see how high you can go.',
    instructions:
      'Drag across the screen or hold left/right (arrow keys / A-D) to steer; jumping is automatic. Walk off one edge to wrap around to the other when steering with keys. Score 1 point per metre climbed, 10 per coin and 25 per stomped spark mine. Cracked ledges crumble under you, touching a mine from the side or below is fatal, and falling off the bottom ends the run.',
    controls: 'Drag, hold arrow keys or A/D to steer.',
    displayOrder: 16,
    engineVersion: '1.0.0',
    width: JUMP_MASTER_W,
    height: JUMP_MASTER_H,
    inputBounds: { aMax: 1, xMax: JUMP_MASTER_W, yMax: 0 },
    // max 240 s: drag-steered inputs carry x, so this keeps the worst-case payload under the API budget
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2347, 3516, 3665, 3896],
    params: {
      jumpVelocity: { kind: 'int', min: 620, max: 820, def: 720, label: 'Jump strength (px/s)' },
      springVelocity: { kind: 'int', min: 900, max: 1400, def: 1150, label: 'Spring strength (px/s)' },
      steerSpeed: { kind: 'int', min: 200, max: 400, def: 300, label: 'Steering speed (px/s)' },
      movingChanceMaxPct: { kind: 'int', min: 0, max: 60, def: 40, label: 'Moving ledge chance at full difficulty (%)' },
      breakingChanceMaxPct: { kind: 'int', min: 0, max: 60, def: 45, label: 'Crumbling decoy chance at full difficulty (%)' },
      springChancePct: { kind: 'int', min: 0, max: 20, def: 7, label: 'Spring chance (%)' },
      hazardStartHeight: { kind: 'int', min: 500, max: 6000, def: 3500, label: 'Spark mines appear above (px)' },
    },
  },
  create: (seed, cfg) => {
    const sim = new JumpMasterSim(seed, cfg);
    JUMP_MASTER_CFG.set(sim, cfg);
    return sim;
  },
  bot: (sim, rng) => {
    const cfg = JUMP_MASTER_CFG.get(sim);
    return cfg ? jumpMasterBot(sim, rng, cfg) : null;
  },
});
