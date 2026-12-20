import { detSin, unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { shootFilter, shootRandInt } from './shooting-common.js';

export interface SharkHunterConfig extends TickConfigBase {
  harpoonSpeed: number;
  harpoonRange: number;
  reelSpeed: number;
  diverPenalty: number;
  jamMs: number;
  spawnPct: number;
  maxSharks: number;
}

/** a=0 fire the harpoon toward (x,y). */
export const SHARK_HUNTER_ACT = { fire: 0 } as const;

export const SH_W = 640;
export const SH_H = 400;
export const SH_GUN_X = 320;
export const SH_GUN_Y = 384;

export interface SharkHunterSpecies {
  name: string;
  /** Half-length / half-height of the hit ellipse. */
  rx: number;
  ry: number;
  speed: number;
  hp: number;
  pts: number;
}

/** 0 reef, 1 mako, 2 hammerhead, 3 tiger, 4 great white, 5 golden grouper (bonus). */
export const SH_SPECIES: readonly SharkHunterSpecies[] = [
  { name: 'Reef shark', rx: 26, ry: 10, speed: 85, hp: 1, pts: 40 },
  { name: 'Mako', rx: 24, ry: 9, speed: 190, hp: 1, pts: 120 },
  { name: 'Hammerhead', rx: 32, ry: 12, speed: 80, hp: 2, pts: 110 },
  { name: 'Tiger shark', rx: 38, ry: 14, speed: 62, hp: 3, pts: 190 },
  { name: 'Great white', rx: 50, ry: 18, speed: 48, hp: 5, pts: 420 },
  { name: 'Golden grouper', rx: 15, ry: 9, speed: 150, hp: 1, pts: 260 },
];

export interface SharkHunterShark {
  id: number;
  species: number;
  x: number;
  y: number;
  dir: 1 | -1;
  baseY: number;
  phase: number;
  hp: number;
  fleeMs: number;
  lungeMs: number;
  flash: number;
}

export interface SharkHunterDiver {
  id: number;
  x: number;
  y: number;
  dir: 1 | -1;
  phase: number;
  fleeMs: number;
}

export type SharkHunterHarpoonState = 'ready' | 'flying' | 'reeling' | 'jammed';

/** Tethered-harpoon hunt: one harpoon at a time, reel it back before the next shot. */
export class SharkHunterSim extends TickSimBase {
  state: SharkHunterHarpoonState = 'ready';
  hx = SH_GUN_X;
  hy = SH_GUN_Y;
  hvx = 0;
  hvy = 0;
  travel = 0;
  /** Species index being hauled in, or -1. */
  hauling = -1;
  jamMs = 0;
  /** Last aim direction (for drawing the mount). */
  aimX = 0;
  aimY = -1;
  sharks: SharkHunterShark[] = [];
  divers: SharkHunterDiver[] = [];
  streak = 0;
  bestStreak = 0;
  shots = 0;
  catches = 0;
  misses = 0;
  diverHits = 0;
  bigCatches = 0;
  frenzy = false;
  private spawnCd = 600;
  private diverCd: number;
  private frenzyCd: number;
  private frenzyMs = 0;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: SharkHunterConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:shark-hunter`);
    this.diverCd = shootRandInt(this.rng, 3000, 6000);
    this.frenzyCd = shootRandInt(this.rng, 28000, 36000);
  }

  get multiplierTenths(): number {
    return 10 + 5 * Math.min(4, Math.floor(this.streak / 2));
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 0 || this.state !== 'ready') return;
    const dx = x - SH_GUN_X;
    const dy = y - SH_GUN_Y;
    if (dy > -12) return; // must aim upward
    const u = unitVector(dx, dy);
    this.aimX = u.x;
    this.aimY = u.y;
    this.hx = SH_GUN_X + u.x * 22;
    this.hy = SH_GUN_Y + u.y * 22;
    this.hvx = u.x * this.cfg.harpoonSpeed;
    this.hvy = u.y * this.cfg.harpoonSpeed;
    this.travel = 0;
    this.hauling = -1;
    this.state = 'flying';
    this.shots += 1;
    this.emit('fire', this.hx, this.hy);
  }

  private pickSpecies(): number {
    const t = this.elapsedMs / 1000;
    const r = this.rng() * 100;
    if (this.frenzy) return r < 70 ? 0 : r < 92 ? 1 : 5;
    // Bigger and faster species become more common as the round goes on.
    const late = Math.min(1, t / 90);
    if (r < 4) return 5;
    if (r < 4 + 4 + late * 6) return 4;
    if (r < 18 + late * 10) return 3;
    if (r < 34 + late * 14) return 1;
    if (r < 56 + late * 10) return 2;
    return 0;
  }

  private spawnShark(): void {
    if (this.sharks.length >= this.cfg.maxSharks) return;
    const sp = this.pickSpecies();
    const s = SH_SPECIES[sp]!;
    const dir: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
    const y = 50 + Math.floor(this.rng() * 270);
    this.sharks.push({
      id: this.nextId++,
      species: sp,
      x: dir > 0 ? -s.rx - 10 : SH_W + s.rx + 10,
      y,
      dir,
      baseY: y,
      phase: this.rng() * 6.28,
      hp: s.hp,
      fleeMs: 0,
      lungeMs: 0,
      flash: 0,
    });
    if (sp === 4) this.emit('bigShark', dir > 0 ? 20 : SH_W - 20, y);
  }

  private hitShark(k: SharkHunterShark): void {
    const s = SH_SPECIES[k.species]!;
    k.hp -= 1;
    k.flash = 120;
    if (k.hp <= 0) {
      this.streak += 1;
      this.catches += 1;
      if (k.species >= 3) this.bigCatches += 1;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      const pts = Math.floor((s.pts * this.multiplierTenths) / 10);
      this.score += pts;
      this.emit('catch', k.x, k.y, k.species, `+${pts}`);
      this.hauling = k.species;
      k.hp = -99; // removed below
    } else {
      this.score += 10;
      this.emit('wound', k.x, k.y, k.hp, '+10');
      k.fleeMs = 900;
    }
    this.state = 'reeling';
  }

  private hitDiver(d: SharkHunterDiver): void {
    this.diverHits += 1;
    this.streak = 0;
    const pen = Math.min(this.score, this.cfg.diverPenalty);
    this.score -= pen;
    this.emit('diver', d.x, d.y, pen, `-${pen}`);
    d.fleeMs = 4000;
    this.jamMs = this.cfg.jamMs;
    this.state = 'reeling';
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;

    // Spawning (frenzy = burst of small sharks every ~30 s)
    this.frenzyCd -= ms;
    if (!this.frenzy && this.frenzyCd <= 0) {
      this.frenzy = true;
      this.frenzyMs = 6000;
      this.emit('frenzy', SH_W / 2, 120);
    }
    if (this.frenzy) {
      this.frenzyMs -= ms;
      if (this.frenzyMs <= 0) {
        this.frenzy = false;
        this.frenzyCd = shootRandInt(this.rng, 26000, 34000);
      }
    }
    this.spawnCd -= ms;
    if (this.spawnCd <= 0) {
      this.spawnShark();
      const base = this.frenzy ? 380 : Math.max(650, 1500 - this.elapsedMs / 120);
      this.spawnCd = (base * (0.6 + this.rng() * 0.8) * 100) / this.cfg.spawnPct;
    }
    this.diverCd -= ms;
    if (this.diverCd <= 0) {
      this.diverCd = shootRandInt(this.rng, 6000, 11000);
      if (this.divers.length < 2) {
        const dir: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
        this.divers.push({ id: this.nextId++, x: dir > 0 ? -20 : SH_W + 20, y: 90 + Math.floor(this.rng() * 220), dir, phase: 0, fleeMs: 0 });
      }
    }

    // Sharks
    for (const k of this.sharks) {
      const s = SH_SPECIES[k.species]!;
      if (k.flash > 0) k.flash -= ms;
      let speed = s.speed * (1 + this.elapsedMs / 240000);
      if (k.fleeMs > 0) {
        k.fleeMs -= ms;
        speed *= 1.9;
      }
      if (k.species === 4) {
        if (k.lungeMs > 0) {
          k.lungeMs -= ms;
          speed *= 2.6;
        } else if (this.rng() < dt * 0.35) {
          k.lungeMs = 700;
          this.emit('lunge', k.x, k.y);
        }
      }
      k.x += k.dir * speed * dt;
      k.phase += dt * (k.species === 2 ? 2.4 : 1.4);
      const amp = k.species === 2 ? 34 : k.species === 1 ? 6 : 14;
      k.y = k.baseY + detSin(k.phase) * amp;
    }
    for (const d of this.divers) {
      d.phase += dt * 3;
      const sp = d.fleeMs > 0 ? 120 : 42;
      if (d.fleeMs > 0) d.fleeMs -= ms;
      d.x += d.dir * sp * dt;
      d.y += detSin(d.phase) * 10 * dt;
    }

    // Harpoon
    if (this.state === 'flying') {
      // Water drag slows the harpoon slightly along its path.
      const drag = 1 - 0.35 * dt;
      this.hvx *= drag;
      this.hvy *= drag;
      const sx = this.hvx * dt;
      const sy = this.hvy * dt;
      // Two sub-steps against tunnelling through thin fish.
      for (let i = 0; i < 2 && this.state === 'flying'; i += 1) {
        this.hx += sx / 2;
        this.hy += sy / 2;
        this.travel += Math.sqrt(sx * sx + sy * sy) / 2;
        for (const d of this.divers) {
          if (d.fleeMs <= 0 && (this.hx - d.x) * (this.hx - d.x) / 196 + (this.hy - d.y) * (this.hy - d.y) / 324 <= 1) {
            this.hitDiver(d);
            break;
          }
        }
        if (this.state !== 'flying') break;
        for (const k of this.sharks) {
          if (k.hp <= 0) continue;
          const s = SH_SPECIES[k.species]!;
          const dx = (this.hx - k.x) / (s.rx + 3);
          const dy = (this.hy - k.y) / (s.ry + 3);
          if (dx * dx + dy * dy <= 1) {
            this.hitShark(k);
            break;
          }
        }
      }
      if (this.state === 'flying' && (this.travel >= this.cfg.harpoonRange || this.hx < -10 || this.hx > SH_W + 10 || this.hy < -10)) {
        this.state = 'reeling';
        this.streak = 0;
        this.misses += 1;
        this.emit('miss', this.hx, this.hy);
      }
    } else if (this.state === 'reeling') {
      const dx = SH_GUN_X - this.hx;
      const dy = SH_GUN_Y - this.hy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const step = (this.hauling >= 0 ? this.cfg.reelSpeed * (this.hauling >= 3 ? 0.55 : 0.75) : this.cfg.reelSpeed) * dt;
      if (d <= step + 22) {
        this.hx = SH_GUN_X;
        this.hy = SH_GUN_Y;
        if (this.hauling >= 0) this.emit('landed', SH_GUN_X, SH_GUN_Y - 30, this.hauling);
        this.hauling = -1;
        this.state = this.jamMs > 0 ? 'jammed' : 'ready';
        if (this.state === 'ready') this.emit('ready', SH_GUN_X, SH_GUN_Y);
      } else {
        this.hx += (dx / d) * step;
        this.hy += (dy / d) * step;
      }
    } else if (this.state === 'jammed') {
      this.jamMs -= ms;
      if (this.jamMs <= 0) {
        this.jamMs = 0;
        this.state = 'ready';
        this.emit('ready', SH_GUN_X, SH_GUN_Y);
      }
    }

    shootFilter(this.sharks, (k) => k.hp > -50 && k.x > -90 && k.x < SH_W + 90);
    shootFilter(this.divers, (d) => d.x > -40 && d.x < SH_W + 40);
  }

  protected override onTimeUp(): void {
    if (this.shots > 0) {
      const acc = Math.floor((this.catches * 100) / this.shots);
      const bonus = acc * 4;
      if (bonus > 0) {
        this.score += bonus;
        this.emit('bonus', SH_W / 2, 160, bonus, `ACCURACY ${acc}% +${bonus}`);
      }
    }
  }

  summary(): Record<string, unknown> {
    return {
      shots: this.shots,
      catches: this.catches,
      bigCatches: this.bigCatches,
      misses: this.misses,
      diverHits: this.diverHits,
      bestStreak: this.bestStreak,
    };
  }
}

export const SHARK_HUNTER = defineTickGame<SharkHunterConfig, SharkHunterSim>({
  meta: {
    id: 'shark-hunter',
    name: 'Shark Hunter',
    category: 'shooting',
    description:
      'One tethered harpoon, a sea full of sharks. Lead your shot, haul in the catch and reel back before the next throw — but never hit a diver.',
    instructions:
      'Tap (or aim with the arrow keys and press Space) to fire the harpoon toward a point. You have one harpoon: after it hits or reaches the end of its line it reels back, and you can fire again only when it is home — heavy catches reel in slower. Reef sharks and makos fall in one hit; hammerheads need 2, tiger sharks 3 and great whites 5, fleeing faster after every hit. Hitting a diver costs points and jams the gun. Consecutive catches raise a multiplier up to x3; accuracy adds a bonus at the end.',
    controls: 'Tap to fire · Arrow keys aim, Space fires.',
    displayOrder: 6,
    engineVersion: '1.0.0',
    width: SH_W,
    height: SH_H,
    inputBounds: { aMax: 0, xMax: SH_W, yMax: SH_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [8340, 9464, 10059, 11349],
    params: {
      harpoonSpeed: { kind: 'int', min: 300, max: 900, def: 560, label: 'Harpoon speed (px/s)' },
      harpoonRange: { kind: 'int', min: 250, max: 700, def: 470, label: 'Line length (px)' },
      reelSpeed: { kind: 'int', min: 300, max: 1500, def: 820, label: 'Reel speed (px/s)' },
      diverPenalty: { kind: 'int', min: 0, max: 600, def: 150, label: 'Diver hit penalty' },
      jamMs: { kind: 'int', min: 0, max: 4000, def: 1500, label: 'Jam after diver hit (ms)' },
      spawnPct: { kind: 'int', min: 50, max: 200, def: 100, label: 'Shark spawn rate (%)' },
      maxSharks: { kind: 'int', min: 4, max: 16, def: 10, label: 'Max sharks at once' },
    },
  },
  create: (seed, cfg) => new SharkHunterSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only; acts every 100 ms with a human-ish think time.
    if (sim.state !== 'ready' || sim.elapsedMs % 100 !== 0 || rng() < 0.6) return null;
    const hs = 560;
    let best: { x: number; y: number; v: number; sp: number } | null = null;
    for (const k of sim.sharks) {
      const s = SH_SPECIES[k.species]!;
      if (k.x < 10 || k.x > SH_W - 10) continue;
      const speed = s.speed * (k.fleeMs > 0 ? 1.9 : 1) * (1 + sim.elapsedMs / 240000) * k.dir;
      let px = k.x;
      let t = 0;
      for (let i = 0; i < 3; i += 1) {
        const dx = px - SH_GUN_X;
        const dy = k.baseY - SH_GUN_Y;
        t = Math.sqrt(dx * dx + dy * dy) / (hs * 0.93);
        px = k.x + speed * t;
      }
      const dist = Math.sqrt((px - SH_GUN_X) ** 2 + (k.y - SH_GUN_Y) ** 2);
      if (dist > 440 || px < 0 || px > SH_W) continue;
      // Skip shots whose line passes near a diver.
      let blocked = false;
      for (const d of sim.divers) {
        const ux = (px - SH_GUN_X) / dist;
        const uy = (k.y - SH_GUN_Y) / dist;
        const proj = (d.x - SH_GUN_X) * ux + (d.y - SH_GUN_Y) * uy;
        if (proj > 0 && proj < dist) {
          const perp = Math.abs((d.x - SH_GUN_X) * uy - (d.y - SH_GUN_Y) * ux);
          if (perp < 30) blocked = true;
        }
      }
      if (blocked) continue;
      const v = (s.pts / s.hp) / (1 + t * 2) / (1 + Math.abs(speed) / 200);
      if (!best || v > best.v) best = { x: px, y: k.y, v, sp: Math.abs(speed) };
    }
    if (!best) return null;
    // Lead error grows with target speed (fast sharks are hard to judge).
    const ex = (rng() - 0.5) * (34 + best.sp * 0.5);
    const ey = (rng() - 0.5) * 14;
    return [0, Math.round(Math.min(SH_W, Math.max(0, best.x + ex))), Math.round(Math.min(SH_H - 30, Math.max(0, best.y + ey)))];
  },
});
