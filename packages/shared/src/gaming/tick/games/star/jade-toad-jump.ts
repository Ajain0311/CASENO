import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TOAD_W = 400;
export const TOAD_H = 540;

export interface PondRow {
  id: number;
  /** 0..2 safe/open pads, boolean whether pad exists */
  pads: [boolean, boolean, boolean];
  koiLane: number; // -1 or 0..2
  dewLane: number; // -1 or 0..2
}

export interface Dragonfly {
  x: number;
  y: number;
  vx: number;
  active: boolean;
}

export class JadeToadJumpSim extends TickSimBase {
  private readonly rng: () => number;
  lane = 1;
  fromLane = 1;
  toLane = 1;
  airMs = 0; // >0 while hopping (340ms)
  hopDurationMs = 340;
  tongueMs = 0;

  /** Current pad sink progress 0..1 */
  padSink = 0;
  koiWarningMs = 0;
  dewMs = 0;

  rows: PondRow[] = [];
  nextRowId = 1;
  dragonfly: Dragonfly = { x: 200, y: 260, vx: 135, active: false };
  flyCooldownMs = 1800;

  hops = 0;
  fliesCaught = 0;
  koiDodges = 0;
  streak = 1;
  bestStreak = 1;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:jade-toad-jump`);
    for (let i = 0; i < 4; i += 1) {
      this.pushRow();
    }
    this.rows[0]!.pads = [true, true, true];
    this.rows[0]!.koiLane = -1;
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private pushRow(): void {
    const id = this.nextRowId++;
    const order = seededShuffle([0, 1, 2], this.rng);
    const pads: [boolean, boolean, boolean] = [false, false, false];
    const openCount = id > 5 && this.rng() > 0.55 ? 1 : 2;
    for (let i = 0; i < openCount; i += 1) {
      pads[order[i]!] = true;
    }
    const koiLane = id >= 3 && this.rng() > 0.45 ? order[0]! : -1;
    const dewLane = id % 6 === 0 ? order[0]! : -1;
    this.rows.push({ id, pads, koiLane, dewLane });
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 4) return;

    // Tongue snatch works anytime, especially mid-air!
    if (a === 4) {
      if (this.tongueMs <= 0) {
        this.tongueMs = 190;
        this.tryCatchDragonfly();
      }
      return;
    }

    if (this.airMs > 0) return; // Wait until current hop lands

    const targetLane = a === 3 ? this.lane : a;
    const doubleHop = a === 3;
    this.fromLane = this.lane;
    this.toLane = targetLane;
    this.airMs = this.hopDurationMs;

    const nextRow = doubleHop ? this.rows[2] : this.rows[1];
    const hadKoiDodge = this.rows[0]?.koiLane === this.lane && this.koiWarningMs > 0 && this.koiWarningMs < 700;

    // Advance rows
    const stepCount = doubleHop ? 2 : 1;
    for (let s = 0; s < stepCount; s += 1) {
      this.rows.shift();
      this.pushRow();
    }
    this.lane = targetLane;
    this.padSink = 0;
    this.koiWarningMs = this.rows[0]?.koiLane === this.lane ? 1450 : 0;

    if (nextRow && nextRow.pads[targetLane]) {
      this.hops += 1;
      this.streak = Math.min(5, this.streak + 1);
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      let pts = (doubleHop ? 34 : 20) * this.streak;
      if (hadKoiDodge) {
        this.koiDodges += 1;
        pts += 22 * this.streak;
        this.emit('dodge', targetLane, 360, pts, `KOI DODGE +${pts}`);
      } else {
        this.emit('hop', targetLane, 360, pts, `+${pts}`);
      }
      if (nextRow.dewLane === targetLane) {
        this.dewMs = 5000;
        pts += 35;
        this.emit('power', targetLane, 340, 35, 'LOTUS DEW!');
      }
      this.score += pts;
    } else {
      this.applySplash(targetLane, 'SPLASH!');
    }
  }

  private tryCatchDragonfly(): void {
    if (!this.dragonfly.active) return;
    const toadX = 80 + this.lane * 120;
    const reach = this.dewMs > 0 ? 150 : 95;
    if (Math.abs(this.dragonfly.x - toadX) <= reach) {
      this.dragonfly.active = false;
      this.flyCooldownMs = 1500;
      this.fliesCaught += 1;
      const airBonus = this.airMs > 0 ? 18 : 0;
      const pts = (32 + airBonus) * this.streak;
      this.score += pts;
      this.emit('snatch', Math.round(this.dragonfly.x), Math.round(this.dragonfly.y), pts, `SNAP +${pts}`);
    } else {
      this.emit('tongue', toadX, 310);
    }
  }

  private applySplash(lane: number, label: string): void {
    this.mistakes += 1;
    this.streak = 1;
    this.score = Math.max(0, this.score - 12);
    this.emit('bad', lane, 370, 12, label);
    // Recover onto nearest safe pad on current row
    const cur = this.rows[0];
    if (cur) {
      cur.pads[lane] = true;
      cur.koiLane = -1;
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / 45000);

    if (this.dewMs > 0) this.dewMs = Math.max(0, this.dewMs - ms);
    if (this.tongueMs > 0) this.tongueMs = Math.max(0, this.tongueMs - ms);
    if (this.airMs > 0) {
      this.airMs = Math.max(0, this.airMs - ms);
    } else {
      const sinkRate = (0.42 + diff * 0.28) * (this.dewMs > 0 ? 0.5 : 1);
      this.padSink += sinkRate * dt;
      if (this.padSink >= 1) {
        this.padSink = 0;
        this.applySplash(this.lane, 'SUNK!');
      }
      if (this.koiWarningMs > 0) {
        this.koiWarningMs -= ms;
        if (this.koiWarningMs <= 0) {
          this.koiWarningMs = 0;
          this.applySplash(this.lane, 'KOI SNAP!');
        }
      }
    }

    if (this.dragonfly.active) {
      this.dragonfly.x += this.dragonfly.vx * dt;
      if (this.dragonfly.x < -30 || this.dragonfly.x > TOAD_W + 30) {
        this.dragonfly.active = false;
        this.flyCooldownMs = 1300;
      }
    } else {
      this.flyCooldownMs -= ms;
      if (this.flyCooldownMs <= 0) {
        const fromLeft = this.rng() > 0.5;
        this.dragonfly = {
          x: fromLeft ? -15 : TOAD_W + 15,
          y: 230 + this.rand(70),
          vx: (fromLeft ? 1 : -1) * (130 + diff * 55),
          active: true,
        };
      }
    }
  }

  botNextAction(rng: () => number): number | null {
    if (this.dragonfly.active && this.tongueMs <= 0) {
      const toadX = 80 + this.lane * 120;
      const reach = this.dewMs > 0 ? 140 : 90;
      if (Math.abs(this.dragonfly.x - toadX) <= reach) return 4;
    }
    if (this.airMs > 0) return null;
    const next = this.rows[1];
    if (!next) return null;
    const safeLanes = [0, 1, 2].filter((i) => next.pads[i]);
    if (safeLanes.length === 0) return 3;
    const preferred = safeLanes.find((i) => next.dewLane === i) ?? safeLanes[Math.floor(rng() * safeLanes.length)]!;
    return rng() > 0.12 ? preferred : Math.floor(rng() * 3);
  }

  summary(): Record<string, unknown> {
    return {
      hops: this.hops,
      fliesCaught: this.fliesCaught,
      koiDodges: this.koiDodges,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const JADE_TOAD_JUMP = defineTickGame<TickConfigBase, JadeToadJumpSim>({
  meta: {
    id: 'jade-toad-jump',
    name: 'Jade Toad Jump',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Leap across sinking lotus pads on a koi pond while snapping your tongue mid-air at golden dragonflies.',
    instructions: 'Tap a lane with a lotus bloom before your pad sinks or a koi lunges! Tap Tongue / Space mid-air to snag dragonflies.',
    controls: 'Tap lanes (1–3 / Arrows) to hop; tap Jump Ahead (W / ArrowUp) to double-hop; Space to flick tongue.',
    displayOrder: 124,
    width: TOAD_W,
    height: TOAD_H,
    inputBounds: { aMax: 4, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [10500, 11100, 11500, 12100],
    params: {},
  },
  create: (seed, cfg) => new JadeToadJumpSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 280 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
