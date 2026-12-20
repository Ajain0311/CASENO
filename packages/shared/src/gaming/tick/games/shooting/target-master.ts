import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { shootRandInt } from './shooting-common.js';

export interface TargetMasterConfig extends TickConfigBase {
  magazine: number;
  reloadMs: number;
  railSpeedPct: number;
  stageSeconds: number;
  popupsEnabled: boolean;
  flyersEnabled: boolean;
}

/** a=0 shoot at (x,y) (instant hitscan); a=1 reload. */
export const TARGET_MASTER_ACT = { shoot: 0, reload: 1 } as const;

export const TM_W = 640;
export const TM_H = 400;
export const TM_RAIL_Y = [92, 178, 262] as const;
export const TM_COUNTER_Y = 338;
const LOOP = TM_W + 120;

/** 0 rail target, 1 pop-up, 2 flying disc. */
export interface TargetMasterTarget {
  id: number;
  kind: 0 | 1 | 2;
  rail: number;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  /** Rail targets: ms until it stands up again (0 = standing). */
  downMs: number;
  /** Pop-ups: ms alive and total life. Flyers: unused. */
  age: number;
  life: number;
  hit: boolean;
}

/** Ring thresholds as fractions of the radius: bull, inner, middle, outer. */
export const TM_RINGS = [0.2, 0.45, 0.7, 1] as const;
const RING_PTS = [100, 60, 40, 20];

/** Shooting gallery: rails, pop-ups and clay discs; ring scoring, limited ammo, streaks. */
export class TargetMasterSim extends TickSimBase {
  targets: TargetMasterTarget[] = [];
  ammo: number;
  reloadLeft = 0;
  /** Full reload duration (ms), for the client progress bar. */
  readonly reloadTotal: number;
  stage = 1;
  streak = 0;
  bestStreak = 0;
  shots = 0;
  hits = 0;
  bulls = 0;
  flyerHits = 0;
  /** Rail speeds (signed px/s at stage 1). */
  railSpeed: number[] = [];
  private popCd: number;
  private flyCd: number;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: TargetMasterConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:target-master`);
    this.ammo = cfg.magazine;
    this.reloadTotal = cfg.reloadMs;
    const firstDir = this.rng() < 0.5 ? 1 : -1;
    for (let rail = 0; rail < 3; rail += 1) {
      const base = [70, 95, 125][rail]! * (0.85 + this.rng() * 0.3);
      this.railSpeed.push(base * (rail % 2 === 0 ? firstDir : -firstDir));
      const n = 4;
      const off = this.rng() * (LOOP / n);
      for (let i = 0; i < n; i += 1) {
        this.targets.push(this.makeRail(rail, -60 + off + (i * LOOP) / n));
      }
    }
    this.popCd = shootRandInt(this.rng, 1800, 3200);
    this.flyCd = shootRandInt(this.rng, 6000, 9000);
  }

  private makeRail(rail: number, x: number): TargetMasterTarget {
    const r = [27, 23, 19][rail]! + Math.floor(this.rng() * 5) - 2;
    return { id: this.nextId++, kind: 0, rail, x, y: TM_RAIL_Y[rail]!, r, vx: 0, vy: 0, downMs: 0, age: 0, life: 0, hit: false };
  }

  get speedK(): number {
    return (1 + 0.2 * (this.stage - 1)) * (this.cfg.railSpeedPct / 100);
  }

  get reloading(): boolean {
    return this.reloadLeft > 0;
  }

  /** Can this target be hit right now? (read-only) */
  hittable(t: TargetMasterTarget): boolean {
    if (t.hit) return false;
    if (t.kind === 0) return t.downMs <= 0;
    if (t.kind === 1) return this.popupRise(t) >= 0.6;
    return true;
  }

  /** Pop-up rise fraction 0..1 (read-only). */
  popupRise(t: TargetMasterTarget): number {
    const up = 180;
    if (t.age < up) return t.age / up;
    if (t.age > t.life - up) return Math.max(0, (t.life - t.age) / up);
    return 1;
  }

  /** Current centre y of a target (pop-ups slide up from behind the counter). */
  centreY(t: TargetMasterTarget): number {
    if (t.kind === 1) return TM_COUNTER_Y + t.r + 4 - this.popupRise(t) * (t.r * 2 + 18);
    return t.y;
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 1) {
      if (!this.reloading && this.ammo < this.cfg.magazine) {
        this.reloadLeft = this.cfg.reloadMs;
        this.emit('reload');
      }
      return;
    }
    if (a !== 0) return;
    if (this.reloading || this.ammo <= 0) {
      this.emit('dry', x, y);
      return;
    }
    this.ammo -= 1;
    this.shots += 1;
    this.emit('shot', x, y);
    // Front-most first: pop-ups, flyers, then rails nearest the shooter.
    const order: TargetMasterTarget[] = [];
    for (const t of this.targets) if (t.kind === 1) order.push(t);
    for (const t of this.targets) if (t.kind === 2) order.push(t);
    for (let rail = 2; rail >= 0; rail -= 1) for (const t of this.targets) if (t.kind === 0 && t.rail === rail) order.push(t);
    let done = false;
    for (const t of order) {
      if (!this.hittable(t)) continue;
      const dx = x - t.x;
      const dy = y - this.centreY(t);
      const d2 = dx * dx + dy * dy;
      if (d2 > t.r * t.r) continue;
      let ring = 3;
      for (let i = 0; i < 4; i += 1) {
        const rr = TM_RINGS[i]! * t.r;
        if (d2 <= rr * rr) {
          ring = i;
          break;
        }
      }
      this.hits += 1;
      this.streak += 1;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      if (ring === 0) this.bulls += 1;
      let pts = RING_PTS[ring]!;
      if (t.kind === 1) pts = Math.floor((pts * 3) / 2);
      if (t.kind === 2) {
        pts = 150 + (ring <= 1 ? 100 : 0);
        this.flyerHits += 1;
      }
      pts += Math.min(50, (this.streak - 1) * 5);
      this.score += pts;
      this.emit('hit', t.x, this.centreY(t), ring, `+${pts}`);
      this.emit('hole', x, y, t.id);
      if (t.kind === 0) {
        t.downMs = 1400 + Math.floor(this.rng() * 600);
      } else {
        t.hit = true;
        if (t.kind === 1) t.age = Math.max(t.age, t.life - 180);
      }
      done = true;
      break;
    }
    if (!done) {
      this.streak = 0;
      this.emit('miss', x, y);
    }
    if (this.ammo <= 0) {
      this.reloadLeft = this.cfg.reloadMs;
      this.emit('reload');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const st = 1 + Math.floor(this.elapsedMs / (this.cfg.stageSeconds * 1000));
    if (st !== this.stage) {
      this.stage = st;
      this.emit('stage', TM_W / 2, 40, st, `STAGE ${st}`);
    }
    if (this.reloadLeft > 0) {
      this.reloadLeft -= ms;
      if (this.reloadLeft <= 0) {
        this.reloadLeft = 0;
        this.ammo = this.cfg.magazine;
        this.emit('reloaded');
      }
    }
    const k = this.speedK;
    for (const t of this.targets) {
      if (t.kind === 0) {
        t.x += this.railSpeed[t.rail]! * k * dt;
        if (t.x > TM_W + 60) t.x -= LOOP;
        else if (t.x < -60) t.x += LOOP;
        if (t.downMs > 0) {
          t.downMs -= ms;
          if (t.downMs <= 0) {
            t.downMs = 0;
            // Stand back up with a fresh (stage-scaled) size.
            t.r = Math.max(13, [27, 23, 19][t.rail]! - (this.stage - 1) * 2 + Math.floor(this.rng() * 5) - 2);
          }
        }
      } else if (t.kind === 1) {
        t.age += ms;
      } else {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.vy += 260 * dt;
      }
    }
    // Remove finished pop-ups and flyers
    this.targets = this.targets.filter((t) => (t.kind === 1 ? t.age < t.life : t.kind === 2 ? !t.hit && t.y < TM_H + 30 && t.x > -40 && t.x < TM_W + 40 : true));

    if (this.cfg.popupsEnabled) {
      this.popCd -= ms;
      if (this.popCd <= 0) {
        this.popCd = shootRandInt(this.rng, 1500, 3000) - Math.min(700, (this.stage - 1) * 200);
        const x = 60 + Math.floor(this.rng() * (TM_W - 120));
        const r = 22 - Math.min(6, (this.stage - 1) * 2);
        const life = Math.max(800, 1500 - (this.stage - 1) * 180);
        this.targets.push({ id: this.nextId++, kind: 1, rail: -1, x, y: TM_COUNTER_Y, r, vx: 0, vy: 0, downMs: 0, age: 0, life, hit: false });
        this.emit('popup', x, TM_COUNTER_Y);
      }
    }
    if (this.cfg.flyersEnabled) {
      this.flyCd -= ms;
      if (this.flyCd <= 0) {
        this.flyCd = shootRandInt(this.rng, 6500, 10000);
        const left = this.rng() < 0.5;
        const vx = (left ? 1 : -1) * (190 + this.rng() * 80);
        this.targets.push({ id: this.nextId++, kind: 2, rail: -1, x: left ? -10 : TM_W + 10, y: 300, r: 15, vx, vy: -(250 + this.rng() * 50), downMs: 0, age: 0, life: 0, hit: false });
        this.emit('flyer', left ? 20 : TM_W - 20, 300);
      }
    }
  }

  protected override onTimeUp(): void {
    if (this.shots === 0) return;
    const acc = Math.floor((this.hits * 100) / this.shots);
    const bonus = acc * 6 + this.bulls * 10;
    if (bonus > 0) {
      this.score += bonus;
      this.emit('bonus', TM_W / 2, 150, bonus, `ACCURACY ${acc}% · BULLS ${this.bulls}  +${bonus}`);
    }
  }

  summary(): Record<string, unknown> {
    return {
      shots: this.shots,
      hits: this.hits,
      bulls: this.bulls,
      flyers: this.flyerHits,
      bestStreak: this.bestStreak,
      stage: this.stage,
    };
  }
}

export const TARGET_MASTER = defineTickGame<TargetMasterConfig, TargetMasterSim>({
  meta: {
    id: 'target-master',
    name: 'Target Master',
    category: 'shooting',
    description:
      'Step up to the gallery. Targets glide on three rails, pop up from the counter and fly overhead as clay discs — every shot is scored by how close you hit the bullseye.',
    instructions:
      'Tap or click a target to shoot it instantly. Rings score 100 (bull), 60, 40 and 20; pop-ups are worth 1.5x and clay discs 150+. Every hit in a row adds a streak bonus; a miss resets it. Your gun holds a limited magazine — it reloads automatically when empty, or press R / tap the ammo panel to reload early. Every stage the rails speed up and targets shrink. Accuracy and bullseyes add a bonus when time runs out.',
    controls: 'Tap/click to shoot · R or tap ammo to reload · Arrow keys move the sight, Space shoots.',
    displayOrder: 7,
    engineVersion: '1.0.0',
    width: TM_W,
    height: TM_H,
    inputBounds: { aMax: 1, xMax: TM_W, yMax: TM_H },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [25871, 26973, 27793, 28622],
    params: {
      magazine: { kind: 'int', min: 3, max: 12, def: 6, label: 'Magazine size' },
      reloadMs: { kind: 'int', min: 400, max: 3000, def: 1200, label: 'Reload time (ms)' },
      railSpeedPct: { kind: 'int', min: 50, max: 200, def: 100, label: 'Rail speed (%)' },
      stageSeconds: { kind: 'int', min: 15, max: 90, def: 30, label: 'Stage length (s)' },
      popupsEnabled: { kind: 'bool', def: true, label: 'Pop-up targets' },
      flyersEnabled: { kind: 'bool', def: true, label: 'Clay discs' },
    },
  },
  create: (seed, cfg) => new TargetMasterSim(seed, cfg),
  bot: (sim, rng) => {
    // Reads sim state only. ~3 shots/s with human-like spread that grows with target speed.
    if (sim.elapsedMs % 100 !== 0 || sim.reloading) return null;
    if (rng() < 0.62) return null;
    let best: { t: TargetMasterTarget; v: number } | null = null;
    for (const t of sim.targets) {
      if (!sim.hittable(t) || t.x < 20 || t.x > TM_W - 20) continue;
      const speed = t.kind === 0 ? Math.abs(sim.railSpeed[t.rail]! * sim.speedK) : t.kind === 2 ? 300 : 0;
      const val = (t.kind === 2 ? 220 : t.kind === 1 ? 80 : 50) * (t.r / 22) / (1 + speed / 160);
      if (!best || val > best.v) best = { t, v: val };
    }
    if (!best) return sim.ammo < 3 ? [1] : null;
    const t = best.t;
    const speed = t.kind === 0 ? sim.railSpeed[t.rail]! * sim.speedK : t.vx;
    // Hand spread plus trigger timing error (about +/-0.2 s) on moving targets.
    const spread = t.r * 0.8;
    const ex = (rng() + rng() - 1) * spread + (rng() - 0.5) * speed * 0.4;
    const ey = (rng() + rng() - 1) * spread;
    return [0, Math.round(Math.min(TM_W, Math.max(0, t.x + ex))), Math.round(Math.min(TM_H, Math.max(0, sim.centreY(t) + ey)))];
  },
});
