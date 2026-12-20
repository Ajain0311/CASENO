import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface NinjaRunConfig extends TickConfigBase {
  startSpeed: number;
  maxSpeed: number;
  speedRampPerSec: number;
  hazardDensity: number;
  lives: number;
}

/** Logical layout (landscape 640x360). Ninja feet at (x, y). */
export const NINJA_RUN_VIEW = { w: 640, h: 360, x: 140, halfW: 11, standH: 44, slideH: 22 } as const;
/** a: 1 = jump (double jump in the air), 2 = slide (dive when airborne). */
export const NINJA_RUN_ACTIONS = { jump: 1, slide: 2 } as const;

export interface NinjaRunGround {
  x0: number;
  x1: number;
  y: number;
}
export type NinjaRunHazardKind = 'spikes' | 'saw' | 'highSaw';
export interface NinjaRunHazard {
  id: number;
  kind: NinjaRunHazardKind;
  /** World x centre. */
  x: number;
  /** Half width (spikes) or radius (saws). */
  r: number;
  /** Centre y (saws) or ground y (spikes). */
  y: number;
  passed: boolean;
}
export interface NinjaRunPickup {
  id: number;
  x: number;
  y: number;
  scroll: boolean;
}

const V = NINJA_RUN_VIEW;
const GRAVITY = 1900;
const JUMP_V = 640;
const DOUBLE_V = 560;

/**
 * Side-scrolling ninja runner. Ground segments, gaps and hazards are generated from the seed with
 * every gap kept inside single-jump reach at the current speed, so each course is clearable.
 */
export class NinjaRunSim extends TickSimBase {
  y = 280;
  vy = 0;
  onGround = true;
  jumps = 0;
  slideMs = 0;
  dist = 0;
  speed: number;
  lives: number;
  invulnMs = 0;
  bonus = 0;
  shurikens = 0;
  scrolls = 0;
  cleared = 0;
  falls = 0;
  hits = 0;
  flips = 0;
  grounds: NinjaRunGround[] = [];
  hazards: NinjaRunHazard[] = [];
  pickups: NinjaRunPickup[] = [];
  private genX = 0;
  private genY = 280;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: NinjaRunConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ninja-run`);
    this.speed = cfg.startSpeed;
    this.lives = cfg.lives;
    this.grounds.push({ x0: -200, x1: 900, y: 280 });
    this.genX = 900;
    this.generate();
  }

  get sliding(): boolean {
    return this.slideMs > 0 && this.onGround;
  }

  get worldX(): number {
    return this.dist + V.x;
  }

  private generate(): void {
    while (this.genX < this.dist + V.w + 500) {
      const level = Math.min(1, this.dist / 30000);
      // Gap sized to the reach of a single jump at the speed we will have when we get there.
      const s = Math.min(this.cfg.maxSpeed, this.speed + 60);
      const air = (2 * JUMP_V) / GRAVITY;
      const gapMax = Math.max(60, s * air * 0.62);
      const gap = this.rng() < 0.55 + level * 0.2 ? 50 + this.rng() * (gapMax - 50) : 0;
      const dy = gap > 0 ? Math.round((this.rng() - 0.5) * 70) : 0;
      const y = Math.max(230, Math.min(305, this.genY + dy));
      const x0 = this.genX + gap;
      const len = 360 + this.rng() * 420 - level * 120;
      const x1 = x0 + len;
      this.grounds.push({ x0, x1, y });
      if (gap > 0) this.addArc(this.genX + gap / 2, Math.min(this.genY, y) - 80, 3);
      // Hazards along the segment, spaced so each can be handled in turn.
      let hx = x0 + 120 + this.rng() * 60;
      const spacing = Math.max(170, 300 - level * 90) / this.cfg.hazardDensity;
      while (hx < x1 - 90) {
        const r = this.rng();
        if (r < 0.62 + level * 0.15) {
          const k = this.rng();
          const kind: NinjaRunHazardKind = k < 0.4 ? 'spikes' : k < 0.7 ? 'saw' : 'highSaw';
          if (kind === 'spikes') {
            const hw = 14 + Math.floor(this.rng() * 3) * 8;
            this.hazards.push({ id: this.nextId++, kind, x: hx, r: hw, y, passed: false });
            this.addArc(hx, y - 92, 3);
          } else if (kind === 'saw') {
            this.hazards.push({ id: this.nextId++, kind, x: hx, r: 18, y: y - 10, passed: false });
            this.addArc(hx, y - 96, 3);
          } else {
            this.hazards.push({ id: this.nextId++, kind, x: hx, r: 17, y: y - 60, passed: false });
            for (let i = -1; i <= 1; i += 1) this.pickups.push({ id: this.nextId++, x: hx + i * 26, y: y - 14, scroll: false });
          }
        } else {
          const n = 3 + Math.floor(this.rng() * 3);
          for (let i = 0; i < n; i += 1) this.pickups.push({ id: this.nextId++, x: hx - 40 + i * 24, y: y - 22, scroll: false });
        }
        hx += spacing * (0.8 + this.rng() * 0.6);
      }
      if (this.rng() < 0.12) this.pickups.push({ id: this.nextId++, x: x0 + len * 0.5, y: y - 130, scroll: true });
      this.genX = x1;
      this.genY = y;
    }
    const cut = this.dist - 200;
    this.grounds = this.grounds.filter((g) => g.x1 > cut);
    this.hazards = this.hazards.filter((h) => h.x + h.r > cut);
    this.pickups = this.pickups.filter((p) => p.x > cut);
  }

  private addArc(cx: number, topY: number, n: number): void {
    for (let i = 0; i < n; i += 1) {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5;
      this.pickups.push({ id: this.nextId++, x: cx + t * 70, y: topY + t * t * 60, scroll: false });
    }
  }

  groundAt(wx: number): NinjaRunGround | null {
    for (const g of this.grounds) if (wx >= g.x0 && wx <= g.x1) return g;
    return null;
  }

  input(a: number): void {
    if (this.over) return;
    if (a === 1) {
      if (this.onGround) {
        this.vy = -JUMP_V;
        this.onGround = false;
        this.jumps = 1;
        this.slideMs = 0;
        this.emit('jump', V.x, this.y);
      } else if (this.jumps < 2) {
        this.vy = -DOUBLE_V;
        this.jumps = 2;
        this.flips += 1;
        this.emit('double', V.x, this.y);
      }
    } else if (a === 2) {
      if (this.onGround) {
        if (this.slideMs <= 0) this.emit('slide', V.x, this.y);
        this.slideMs = 650;
      } else if (this.vy < 520) {
        this.vy = 720;
        this.emit('dive', V.x, this.y);
      }
    }
  }

  private loseLife(kind: string): void {
    this.lives -= 1;
    this.invulnMs = 1500;
    this.emit(kind, V.x, this.y - 20, this.lives);
    if (this.lives <= 0) {
      this.emit('dead', V.x, this.y);
      this.end();
    }
  }

  private respawn(): void {
    // Put the ninja back on the next solid ground ahead.
    const wx = this.worldX;
    let g = this.grounds.find((k) => k.x1 > wx + 40 && k.x0 >= wx - 400) ?? this.grounds[this.grounds.length - 1]!;
    if (g.x0 > wx) this.dist = g.x0 + 30 - V.x;
    g = this.groundAt(this.worldX) ?? g;
    this.y = g.y;
    this.vy = 0;
    this.onGround = true;
    this.jumps = 0;
    this.slideMs = 0;
    // Clear hazards right at the respawn point.
    for (const h of this.hazards) if (Math.abs(h.x - this.worldX) < 140) h.passed = true;
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const sec = this.elapsedMs / 1000;
    this.speed = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + this.cfg.speedRampPerSec * sec);
    this.dist += this.speed * dt;
    this.generate();
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.slideMs > 0) this.slideMs = Math.max(0, this.slideMs - ms);

    const wx = this.worldX;
    const prevY = this.y;
    const g = this.groundAt(wx - V.halfW + 2) ?? this.groundAt(wx + V.halfW - 2);
    if (this.onGround) {
      if (!g || Math.abs(g.y - this.y) > 1) {
        this.onGround = false;
        this.jumps = Math.max(this.jumps, 1);
      } else this.y = g.y;
    }
    if (!this.onGround) {
      this.vy = Math.min(900, this.vy + GRAVITY * dt);
      this.y += this.vy * dt;
      if (g && this.vy >= 0 && prevY <= g.y + 2 && this.y >= g.y) {
        this.y = g.y;
        this.vy = 0;
        this.onGround = true;
        this.jumps = 0;
        this.emit('land', V.x, this.y);
      } else if (g && this.y > g.y + 8) {
        // Ran into the side of a higher ledge.
        this.falls += 1;
        this.loseLife('fall');
        if (!this.over) this.respawn();
        return this.finishStep();
      }
    }
    if (this.y > V.h + 40) {
      this.falls += 1;
      this.loseLife('fall');
      if (!this.over) this.respawn();
      return this.finishStep();
    }

    // Hazards.
    const h = this.sliding ? V.slideH : V.standH;
    const top = this.y - h;
    const left = wx - V.halfW;
    const right = wx + V.halfW;
    for (const z of this.hazards) {
      if (z.passed) continue;
      let hit = false;
      if (z.kind === 'spikes') {
        hit = right > z.x - z.r + 4 && left < z.x + z.r - 4 && this.y > z.y - 14;
      } else {
        const cx = Math.max(left, Math.min(z.x, right));
        const cy = Math.max(top, Math.min(z.y, this.y));
        const dx = z.x - cx;
        const dy = z.y - cy;
        hit = dx * dx + dy * dy < (z.r - 3) * (z.r - 3);
      }
      if (hit && this.invulnMs <= 0) {
        z.passed = true;
        this.hits += 1;
        this.loseLife('hit');
        if (this.over) return this.finishStep();
        continue;
      }
      if (z.x + z.r < left) {
        z.passed = true;
        this.cleared += 1;
        const pts = z.kind === 'highSaw' ? 25 : 15;
        this.bonus += pts;
        this.emit('clear', z.x - this.dist, z.y - 20, pts);
      }
    }

    // Pickups.
    const keep: NinjaRunPickup[] = [];
    for (const p of this.pickups) {
      if (p.x > left - 12 && p.x < right + 12 && p.y > top - 14 && p.y < this.y + 10) {
        const pts = p.scroll ? 80 : 10;
        if (p.scroll) this.scrolls += 1;
        else this.shurikens += 1;
        this.bonus += pts;
        this.emit(p.scroll ? 'scroll' : 'shuriken', p.x - this.dist, p.y, pts);
        continue;
      }
      keep.push(p);
    }
    this.pickups = keep;
    this.finishStep();
  }

  private finishStep(): void {
    this.score = Math.floor(this.dist / 15) + this.bonus;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.floor(this.dist / 15),
      shurikens: this.shurikens,
      scrolls: this.scrolls,
      hazardsCleared: this.cleared,
      hits: this.hits,
      falls: this.falls,
      doubleJumps: this.flips,
    };
  }
}

export const NINJA_RUN = defineTickGame<NinjaRunConfig, NinjaRunSim>({
  meta: {
    id: 'ninja-run',
    name: 'Ninja Run',
    category: 'racing',
    description:
      'Sprint across rooftops as a shadow ninja: leap gaps, double-jump spikes, slide under spinning saws and snatch every golden shuriken while the pace keeps climbing.',
    instructions:
      'Tap, Space or Up to jump — tap again in the air for a double jump. Swipe down, the SLIDE button or Down to slide under high saws (in the air it dives). Spikes and saws cost a life, falling into a gap costs a life; shurikens and scrolls add bonus points. The run ends with no lives left or when the timer runs out.',
    controls: 'Tap / Space / Up: jump (twice for double). Swipe down / Down / SLIDE: slide.',
    displayOrder: 42,
    engineVersion: '1.0.0',
    width: 640,
    height: 360,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [11815, 12030, 12169, 12535],
    params: {
      startSpeed: { kind: 'int', min: 180, max: 340, def: 250, label: 'Start speed (px/s)' },
      maxSpeed: { kind: 'int', min: 320, max: 600, def: 470, label: 'Top speed (px/s)' },
      speedRampPerSec: { kind: 'num', min: 0.5, max: 6, def: 2.6, label: 'Speed gain per second' },
      hazardDensity: { kind: 'num', min: 0.6, max: 1.5, def: 1, label: 'Hazard density' },
      lives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
    },
  },
  create: (seed, cfg) => new NinjaRunSim(seed, cfg),
  bot: (sim, rng) => {
    // Casual runner: reacts to the next obstacle with a slightly noisy timing window.
    if (sim.elapsedMs % 40 !== 0) return null;
    const wx = sim.worldX;
    const lead = sim.speed * (0.16 + rng() * 0.08);
    if (sim.onGround) {
      const g = sim.groundAt(wx);
      if (g && g.x1 - wx < lead + 6 && g.x1 - wx > 0) return [1];
      for (const z of sim.hazards) {
        if (z.passed) continue;
        const d = z.x - z.r - (wx + V.halfW);
        if (d < -z.r) continue;
        if (z.kind === 'highSaw') {
          if (d < sim.speed * 0.12 + 10 && sim.slideMs < 200) return [2];
        } else if (d < lead && d > -4) return [1];
        break;
      }
      return null;
    }
    // In the air: double jump if we would come down in a gap or onto a hazard.
    if (sim.jumps < 2 && sim.vy > 120) {
      const t = 0.18;
      const land = sim.groundAt(wx + sim.speed * t);
      if (!land || land.y < sim.y - 4) return rng() < 0.85 ? [1] : null;
      for (const z of sim.hazards) {
        if (!z.passed && z.kind !== 'highSaw' && Math.abs(z.x - (wx + sim.speed * t)) < z.r + 14) return [1];
      }
    }
    return null;
  },
});
