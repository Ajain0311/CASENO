import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BULL_W = 400;
export const BULL_H = 540;

export type CanyonItemKind = 'timber' | 'granite' | 'banner' | 'salt';

export interface CanyonRow {
  id: number;
  progress: number; // 0 (horizon) -> 1 (player plane)
  lanes: (CanyonItemKind | null)[]; // 5 tracks (0..4)
  resolved: boolean;
}

export class CrimsonBullChargeSim extends TickSimBase {
  private readonly rng: () => number;
  /** Smooth track position 0..4 */
  bullTrack = 2;
  targetTrack = 2;
  charging = false;
  chargeEnergy = 1000; // 0..1000
  saltLickMs = 0;

  rows: CanyonRow[] = [];
  nextRowId = 1;
  spawnTimerMs = 0;

  streak = 1;
  bestStreak = 1;
  smashed = 0;
  banners = 0;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:crimson-bull-charge`);
    this.spawnRow(0.25);
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private spawnRow(initialProgress = 0): void {
    const id = this.nextRowId++;
    const lanes: (CanyonItemKind | null)[] = [null, null, null, null, null];
    const diff = Math.min(1, this.elapsedMs / 45000);

    // Place 1-2 granite pillars (always leave >=2 lanes clear or timber)
    const graniteCount = diff > 0.35 ? 2 : 1;
    const g1 = this.rand(5);
    lanes[g1] = 'granite';
    if (graniteCount === 2) {
      const g2 = (g1 + 2 + this.rand(2)) % 5;
      lanes[g2] = 'granite';
    }

    // Place 1 timber fence on a non-granite lane
    const open = [0, 1, 2, 3, 4].filter((i) => lanes[i] === null);
    if (open.length >= 2) {
      const tIdx = open[this.rand(open.length)]!;
      lanes[tIdx] = 'timber';
    }

    // Place golden banner gate (or salt lick every 7 rows)
    const remaining = [0, 1, 2, 3, 4].filter((i) => lanes[i] === null);
    if (remaining.length > 0) {
      const bIdx = remaining[this.rand(remaining.length)]!;
      lanes[bIdx] = id % 7 === 0 ? 'salt' : 'banner';
    }

    this.rows.push({ id, progress: initialProgress, lanes, resolved: false });
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 6) return;
    if (a <= 4) {
      this.targetTrack = a;
      return;
    }
    if (a === 5) {
      this.charging = true;
      return;
    }
    if (a === 6) {
      this.charging = false;
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / 45000);

    if (this.saltLickMs > 0) {
      this.saltLickMs = Math.max(0, this.saltLickMs - ms);
      this.chargeEnergy = 1000;
    } else if (this.charging) {
      this.chargeEnergy = Math.max(0, this.chargeEnergy - ms * 0.42);
      if (this.chargeEnergy === 0) this.charging = false;
    } else {
      this.chargeEnergy = Math.min(1000, this.chargeEnergy + ms * 0.34);
    }

    // Charging lowers horn and widens turns (slower lateral tracking)
    const steerSpeed = this.charging ? 3.8 : 7.4;
    const delta = this.targetTrack - this.bullTrack;
    if (Math.abs(delta) <= steerSpeed * dt) {
      this.bullTrack = this.targetTrack;
    } else {
      this.bullTrack += Math.sign(delta) * steerSpeed * dt;
    }

    const rowSpeed = (0.48 + diff * 0.24) * (this.charging ? 1.18 : 1);
    this.spawnTimerMs += ms * (this.charging ? 1.15 : 1);
    const interval = Math.max(760, 1180 - diff * 340);
    if (this.spawnTimerMs >= interval) {
      this.spawnTimerMs = 0;
      this.spawnRow(0);
    }

    const bullLane = Math.max(0, Math.min(4, Math.round(this.bullTrack)));
    for (const row of this.rows) {
      row.progress += rowSpeed * dt;
      if (!row.resolved && row.progress >= 0.88) {
        row.resolved = true;
        const item = row.lanes[bullLane];
        const armored = this.charging || this.saltLickMs > 0;
        if (item === 'timber') {
          if (armored) {
            this.smashed += 1;
            this.streak = Math.min(5, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 42 * this.streak;
            this.score += pts;
            this.emit('smash', bullLane, 440, pts, `SMASH +${pts}`);
          } else {
            this.applyCrash(bullLane, 'TIMBER HIT!');
          }
        } else if (item === 'granite') {
          if (this.saltLickMs > 0) {
            this.smashed += 1;
            const pts = 55 * this.streak;
            this.score += pts;
            this.emit('smash', bullLane, 440, pts, `SHATTER +${pts}`);
          } else {
            this.applyCrash(bullLane, 'STONE!');
          }
        } else if (item === 'salt') {
          this.saltLickMs = 4200;
          this.chargeEnergy = 1000;
          this.streak = Math.min(5, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          this.score += 50;
          this.emit('power', bullLane, 440, 50, 'SALT LICK!');
        } else if (item === 'banner') {
          this.banners += 1;
          this.chargeEnergy = Math.min(1000, this.chargeEnergy + 280);
          this.streak = Math.min(5, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 30 * this.streak;
          this.score += pts;
          this.emit('banner', bullLane, 440, pts, `GATE +${pts}`);
        } else {
          const pts = 14 * this.streak;
          this.score += pts;
          this.emit('clear', bullLane, 440, pts, `+${pts}`);
        }
      }
    }

    this.rows = this.rows.filter((r) => r.progress < 1.15);
  }

  private applyCrash(lane: number, label: string): void {
    this.mistakes += 1;
    this.streak = 1;
    this.charging = false;
    this.score = Math.max(0, this.score - 14);
    this.emit('bad', lane, 440, 14, label);
  }

  botNextAction(rng: () => number): number | null {
    const next = this.rows.find((r) => !r.resolved);
    if (!next) return this.charging ? 6 : null;

    // Pick best track: salt > timber (if enough energy) > banner > null
    let bestLane = this.targetTrack;
    let bestVal = -999;
    let wantCharge = false;
    for (let i = 0; i < 5; i += 1) {
      const it = next.lanes[i];
      let val = 10;
      if (it === 'granite') val = this.saltLickMs > 0 ? 40 : -100;
      else if (it === 'salt') val = 90;
      else if (it === 'timber') val = this.chargeEnergy > 240 ? 60 : -50;
      else if (it === 'banner') val = 50;
      val -= Math.abs(i - this.bullTrack) * 4;
      if (val > bestVal) {
        bestVal = val;
        bestLane = i;
        wantCharge = it === 'timber' && this.chargeEnergy > 200;
      }
    }

    if (rng() < 0.05) bestLane = Math.floor(rng() * 5);
    if (bestLane !== this.targetTrack) return bestLane;
    if (wantCharge && !this.charging && Math.abs(this.bullTrack - bestLane) < 0.5) return 5;
    if (!wantCharge && this.charging) return 6;
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      smashed: this.smashed,
      banners: this.banners,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const CRIMSON_BULL_CHARGE = defineTickGame<TickConfigBase, CrimsonBullChargeSim>({
  meta: {
    id: 'crimson-bull-charge',
    name: 'Crimson Bull Charge',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Steer Rojo across 5 sandstone canyon tracks, holding Charge to smash timber fences and releasing to weave granite pillars.',
    instructions: 'Steer across the 5 canyon trails. Hold Charge to lower horns and smash wooden barricades; release to dodge granite boulders.',
    controls: 'Tap/drag lanes (or 1–5 / ArrowLeft–Right) to steer; hold Space / ArrowUp / Charge button to charge.',
    displayOrder: 107,
    width: BULL_W,
    height: BULL_H,
    inputBounds: { aMax: 6, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [7450, 7900, 8225, 8550],
    params: {},
  },
  create: (seed, cfg) => new CrimsonBullChargeSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 200 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
