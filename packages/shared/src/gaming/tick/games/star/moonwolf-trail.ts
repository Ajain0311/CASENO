import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WOLF_W = 960;
export const WOLF_H = 560;
const ARENA_PAD = 42;
const HOME_X = WOLF_W * 0.5;
const HOME_Y = WOLF_H * 0.5;
const HOME_R = 56;

export interface FrostCrystal {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface YetiEnemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  stunMs: number;
}

export class MoonwolfTrailSim extends TickSimBase {
  private readonly rng: () => number;
  crystals: FrostCrystal[] = [];
  yetis: YetiEnemy[] = [];
  trail: Array<{ x: number; y: number }> = [];
  nextId = 1;

  wolfX = HOME_X;
  wolfY = HOME_Y;
  wolfVx = 0;
  wolfVy = 0;
  dirX = 1;
  dirY = 0;

  hearts = 3;
  maxHearts = 3;
  rushMs = 0;
  rushCooldownMs = 0;
  invulnMs = 0;

  loopsClosed = 0;
  yetisFrozen = 0;
  streak = 1;
  bestStreak = 1;
  sampleAccum = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:moonwolf-trail:skate`);
    for (let i = 0; i < 14; i += 1) this.spawnCrystal();
    this.spawnYeti();
    this.spawnYeti();
  }

  private spawnCrystal(): void {
    let x = 0;
    let y = 0;
    for (let t = 0; t < 10; t += 1) {
      x = ARENA_PAD + 30 + this.rng() * (WOLF_W - 2 * (ARENA_PAD + 30));
      y = ARENA_PAD + 30 + this.rng() * (WOLF_H - 2 * (ARENA_PAD + 30));
      if (Math.hypot(x - HOME_X, y - HOME_Y) > HOME_R + 30) break;
    }
    this.crystals.push({ id: this.nextId++, x, y, value: this.rng() < 0.25 ? 80 : 35 });
  }

  private spawnYeti(): void {
    const corner = Math.floor(this.rng() * 4);
    const x = corner % 2 === 0 ? 90 : WOLF_W - 90;
    const y = corner < 2 ? 90 : WOLF_H - 90;
    const a = this.rng() * Math.PI * 2;
    this.yetis.push({ id: this.nextId++, x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, stunMs: 0 });
  }

  private pointInPoly(px: number, py: number, poly: Array<{ x: number; y: number }>): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i]!.x, yi = poly[i]!.y;
      const xj = poly[j]!.x, yj = poly[j]!.y;
      const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * a: 0=aimTarget(x:0..960,y:0..560), 1=howlRush, 2=steerVec(x:0..200,y:0..200)
   */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.wolfX;
      const dy = y - this.wolfY;
      const d = Math.hypot(dx, dy);
      if (d > 8) { this.dirX = dx / d; this.dirY = dy / d; }
    } else if (a === 1) {
      if (this.rushCooldownMs <= 0) {
        this.rushMs = 650;
        this.rushCooldownMs = 2200;
        this.emit('power', Math.round(this.wolfX), Math.round(this.wolfY), 20, 'HOWL RUSH!');
      }
    } else if (a === 2) {
      const vx = (x - 100) / 100;
      const vy = (y - 100) / 100;
      const d = Math.hypot(vx, vy);
      if (d > 0.1) { this.dirX = vx / d; this.dirY = vy / d; }
    }
  }

  private closeLoop(poly: Array<{ x: number; y: number }>): void {
    if (poly.length < 5) {
      this.trail = [];
      return;
    }
    let captured = 0;
    let pts = 0;
    const remaining: FrostCrystal[] = [];
    // Compute loop centroid for extra forgiving edge-claim within 34px
    let cx = 0;
    let cy = 0;
    for (const pt of poly) { cx += pt.x; cy += pt.y; }
    cx /= poly.length;
    cy /= poly.length;
    for (const c of this.crystals) {
      let nearEdge = Math.hypot(c.x - cx, c.y - cy) < 52;
      if (!nearEdge) {
        for (const pt of poly) {
          if (Math.hypot(c.x - pt.x, c.y - pt.y) < 34) { nearEdge = true; break; }
        }
      }
      if (this.pointInPoly(c.x, c.y, poly) || nearEdge) {
        captured += 1;
        pts += c.value;
      } else {
        remaining.push(c);
      }
    }
    this.crystals = remaining;
    while (this.crystals.length < 14) this.spawnCrystal();

    let yetiHits = 0;
    for (const y of this.yetis) {
      if (this.pointInPoly(y.x, y.y, poly)) {
        yetiHits += 1;
        y.stunMs = 3000;
        this.yetisFrozen += 1;
        pts += 180;
      }
    }

    if (captured > 0 || yetiHits > 0) {
      this.loopsClosed += 1;
      this.streak = Math.min(6, this.streak + 1);
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const total = (pts + 40) * this.streak;
      this.score += total;
      this.emit(
        yetiHits > 0 ? 'clear' : 'score',
        Math.round(this.wolfX),
        Math.round(this.wolfY),
        total,
        yetiHits > 0 ? `YETI TRAPPED! +${total}` : `LOOP x${captured}! +${total}`,
      );
    } else {
      this.score += 18;
    }
    this.trail = [];
  }

  private hurtWolf(label: string): void {
    if (this.invulnMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1500;
    this.streak = 1;
    this.trail = [];
    this.wolfX = HOME_X;
    this.wolfY = HOME_Y;
    this.emit('bad', HOME_X, HOME_Y, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.rushMs > 0) this.rushMs = Math.max(0, this.rushMs - ms);
    if (this.rushCooldownMs > 0) this.rushCooldownMs = Math.max(0, this.rushCooldownMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const spd = this.rushMs > 0 ? 390 : 235 + diff * 35;
    this.wolfVx += (this.dirX * spd - this.wolfVx) * Math.min(1, dt * 8.5);
    this.wolfVy += (this.dirY * spd - this.wolfVy) * Math.min(1, dt * 8.5);
    this.wolfX = Math.max(ARENA_PAD, Math.min(WOLF_W - ARENA_PAD, this.wolfX + this.wolfVx * dt));
    this.wolfY = Math.max(ARENA_PAD, Math.min(WOLF_H - ARENA_PAD, this.wolfY + this.wolfVy * dt));

    const inSanctuary = Math.hypot(this.wolfX - HOME_X, this.wolfY - HOME_Y) <= HOME_R;
    if (inSanctuary) {
      if (this.trail.length >= 5) {
        this.closeLoop([...this.trail, { x: HOME_X, y: HOME_Y }]);
      } else {
        this.trail = [];
      }
    } else {
      this.sampleAccum += dt * Math.hypot(this.wolfVx, this.wolfVy);
      if (this.sampleAccum >= 18) {
        this.sampleAccum = 0;
        this.trail.push({ x: this.wolfX, y: this.wolfY });
        // Check self-loop intersection (>= 8 segments back)
        for (let i = 0; i < this.trail.length - 8; i += 1) {
          const p = this.trail[i]!;
          if (Math.hypot(p.x - this.wolfX, p.y - this.wolfY) < 22) {
            this.closeLoop(this.trail.slice(i));
            break;
          }
        }
      }
    }

    // Collect crystals directly if touched too!
    for (let i = this.crystals.length - 1; i >= 0; i -= 1) {
      const c = this.crystals[i]!;
      if (Math.hypot(c.x - this.wolfX, c.y - this.wolfY) < 28) {
        this.score += c.value;
        this.crystals.splice(i, 1);
        this.spawnCrystal();
      }
    }

    // Yetis hunt trail or roam
    if (diff > 0.45 && this.yetis.length < 3) this.spawnYeti();
    for (const y of this.yetis) {
      if (y.stunMs > 0) {
        y.stunMs = Math.max(0, y.stunMs - ms);
        continue;
      }
      const targetPt = { x: this.wolfX, y: this.wolfY };
      const dx = targetPt.x - y.x;
      const dy = targetPt.y - y.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const ySpd = 85 + diff * 50;
      y.vx += ((dx / d) * ySpd - y.vx) * dt * 1.1;
      y.vy += ((dy / d) * ySpd - y.vy) * dt * 1.1;
      y.x = Math.max(ARENA_PAD, Math.min(WOLF_W - ARENA_PAD, y.x + y.vx * dt));
      y.y = Math.max(ARENA_PAD, Math.min(WOLF_H - ARENA_PAD, y.y + y.vy * dt));
      if (y.x <= ARENA_PAD || y.x >= WOLF_W - ARENA_PAD) y.vx *= -1;
      if (y.y <= ARENA_PAD || y.y >= WOLF_H - ARENA_PAD) y.vy *= -1;

      // Never walk into player Sanctuary
      const distHome = Math.hypot(y.x - HOME_X, y.y - HOME_Y);
      if (distHome < HOME_R + 24 && distHome > 0.1) {
        y.x = HOME_X + ((y.x - HOME_X) / distHome) * (HOME_R + 24);
        y.y = HOME_Y + ((y.y - HOME_Y) / distHome) * (HOME_R + 24);
      }

      if (!inSanctuary && Math.hypot(y.x - this.wolfX, y.y - this.wolfY) < 26) {
        this.hurtWolf('YETI STRIKE!');
        break;
      }
      if (!inSanctuary && this.invulnMs <= 0 && this.trail.length >= 6) {
        for (let ti = 2; ti < this.trail.length; ti += 1) {
          const tp = this.trail[ti]!;
          if (Math.hypot(y.x - tp.x, y.y - tp.y) < 16) {
            this.hurtWolf('TRAIL SNAPPED!');
            break;
          }
        }
      }
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    // Skate sweeping loops around the nearest crystal far from yetis, then dash back to sanctuary
    const yetiDanger = this.yetis.some((y) => y.stunMs <= 0 && Math.hypot(y.x - this.wolfX, y.y - this.wolfY) < 105);
    if (yetiDanger && this.rushCooldownMs <= 0) return [1, Math.round(this.wolfX), Math.round(this.wolfY)];

    const phase = (this.elapsedMs % 3200) / 3200;
    const lobe = Math.floor(this.elapsedMs / 3200) % 4;
    let tx = HOME_X;
    let ty = HOME_Y;
    if (phase < 0.72 && !yetiDanger) {
      const baseAngle = lobe * (Math.PI / 2);
      const sweepAngle = baseAngle + (phase / 0.72) * (Math.PI * 0.65);
      const rx = 210;
      const ry = 145;
      tx = Math.max(70, Math.min(WOLF_W - 70, HOME_X + Math.cos(sweepAngle) * rx));
      ty = Math.max(70, Math.min(WOLF_H - 70, HOME_Y + Math.sin(sweepAngle) * ry));
    }
    if (rng() < 0.08) {
      tx += (rng() - 0.5) * 140;
      ty += (rng() - 0.5) * 140;
    }
    return [0, Math.round(tx), Math.round(ty)];
  }

  summary(): Record<string, unknown> {
    return {
      loopsClosed: this.loopsClosed,
      yetisFrozen: this.yetisFrozen,
      heartsLeft: this.hearts,
      bestStreak: this.bestStreak,
    };
  }
}

export const MOONWOLF_TRAIL = defineTickGame<TickConfigBase, MoonwolfTrailSim>({
  meta: {
    id: 'moonwolf-trail',
    name: 'Moonwolf Trail',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: '360° frozen-lake territory loop-carver: skate smoothly leaving aurora trails, encircle crystals & Blizzard Yetis, and shatter whole loops.',
    instructions: 'Steer Rime smoothly across the ice! Close a glowing aurora loop around Frost Crystals or roaming Yetis to shatter them, and keep your 3 Spirit Hearts intact.',
    controls: 'WASD / Arrows or drag toward pointer; Space/Shift for Howl Rush speed burst.',
    displayOrder: 102,
    width: WOLF_W,
    height: WOLF_H,
    inputBounds: { aMax: 2, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [3063, 3496, 4279, 6753],
    params: {},
  },
  create: (seed, cfg) => new MoonwolfTrailSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 200 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
