import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const QILIN_W = 400;
export const QILIN_H = 540;

export type SkySpanKind = 'arch' | 'gap' | 'chasm';

export interface SkySpanRow {
  id: number;
  progress: number; // 0 (horizon) -> 1 (landing)
  /** Per-lane state: 'arch' = safe, 'gap' = broken hole, 'chasm' = full-width jump needed */
  lanes: [SkySpanKind, SkySpanKind, SkySpanKind];
  bellLane: number; // -1 or 0..2 (high bell hit via Sky-Vault!)
  bellNote: number; // 1..3
  ribbonLane: number; // -1 or 0..2
  shoesLane: number; // -1 or 0..2
  resolved: boolean;
}

export class CelestialQilinDashSim extends TickSimBase {
  private readonly rng: () => number;
  lane = 1;
  smoothLane = 1;
  jumpZ = 0; // 0..100
  jumpVz = 0;
  glideMs = 0;
  hasCloudShoes = false;

  rows: SkySpanRow[] = [];
  nextRowId = 1;
  spawnAcc = 0;

  bellChain = 0; // 0..3
  bellsRung = 0;
  chasmsCleared = 0;
  streak = 1;
  bestStreak = 1;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:celestial-qilin-dash`);
    this.spawnRow(0.2);
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private spawnRow(initialProgress = 0): void {
    const id = this.nextRowId++;
    const diff = Math.min(1, this.elapsedMs / 45000);
    const isChasm = id >= 3 && id % 4 === 0;
    const lanes: [SkySpanKind, SkySpanKind, SkySpanKind] = isChasm
      ? ['chasm', 'chasm', 'chasm']
      : ['arch', 'arch', 'arch'];

    if (!isChasm) {
      const order = seededShuffle([0, 1, 2], this.rng);
      lanes[order[0]!] = 'gap';
      if (diff > 0.45 && this.rng() > 0.5) {
        lanes[order[1]!] = 'gap';
      }
    }

    const safeLanes = [0, 1, 2].filter((i) => lanes[i] !== 'gap');
    const bellLane = id % 2 === 0 ? (isChasm ? this.rand(3) : safeLanes[this.rand(safeLanes.length)]!) : -1;
    const bellNote = (this.bellChain % 3) + 1;
    const ribbonLane = !isChasm && id % 5 === 0 ? safeLanes[this.rand(safeLanes.length)]! : -1;
    const shoesLane = !isChasm && id % 8 === 0 && !this.hasCloudShoes ? safeLanes[this.rand(safeLanes.length)]! : -1;

    this.rows.push({
      id,
      progress: initialProgress,
      lanes,
      bellLane,
      bellNote,
      ribbonLane,
      shoesLane,
      resolved: false,
    });
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 3) return;
    if (a <= 2) {
      this.lane = a;
      return;
    }
    if (a === 3 && this.jumpZ <= 2) {
      this.jumpVz = 385;
      this.emit('vault', this.lane, 410);
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / 45000);

    if (this.glideMs > 0) this.glideMs = Math.max(0, this.glideMs - ms);

    // Smooth lane glide
    const ld = this.lane - this.smoothLane;
    if (Math.abs(ld) < 10 * dt) this.smoothLane = this.lane;
    else this.smoothLane += Math.sign(ld) * 10 * dt;

    // Sky-vault gravity
    if (this.jumpZ > 0 || this.jumpVz > 0) {
      this.jumpZ += this.jumpVz * dt;
      this.jumpVz -= (this.glideMs > 0 ? 640 : 1020) * dt;
      if (this.jumpZ <= 0) {
        this.jumpZ = 0;
        this.jumpVz = 0;
      }
    }

    const speed = 0.56 + diff * 0.28;
    this.spawnAcc += ms;
    const interval = Math.max(680, 1080 - diff * 320);
    if (this.spawnAcc >= interval) {
      this.spawnAcc = 0;
      this.spawnRow(0);
    }

    for (const row of this.rows) {
      row.progress += speed * dt;
      if (!row.resolved && row.progress >= 0.88) {
        row.resolved = true;
        const tile = row.lanes[this.lane];
        const airborne = this.jumpZ >= 14 || this.glideMs > 0;

        if (row.shoesLane === this.lane) {
          this.hasCloudShoes = true;
          this.score += 30;
          this.emit('power', this.lane, 410, 30, 'CLOUD SHOES!');
        }
        if (row.ribbonLane === this.lane) {
          this.glideMs = 2800;
          this.score += 35;
          this.emit('ribbon', this.lane, 410, 35, 'WIND GLIDE!');
        }
        if (row.bellLane === this.lane && (this.jumpZ >= 10 || this.glideMs > 0)) {
          this.bellsRung += 1;
          this.bellChain += 1;
          const bellPts = 32 * this.streak;
          this.score += bellPts;
          if (this.bellChain >= 3) {
            this.bellChain = 0;
            this.hasCloudShoes = true;
            this.score += 65;
            this.emit('chime', this.lane, 340, bellPts + 65, 'HARMONY +65!');
          } else {
            this.emit('bell', this.lane, 340, bellPts, `BELL ${row.bellNote} +${bellPts}`);
          }
        }

        if (tile === 'arch' || airborne) {
          if (tile === 'chasm') this.chasmsCleared += 1;
          this.streak = Math.min(5, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (tile === 'chasm' ? 32 : 20) * this.streak;
          this.score += pts;
          this.emit('clear', this.lane, 410, pts, tile === 'chasm' ? `VAULT +${pts}` : `+${pts}`);
        } else if (this.hasCloudShoes) {
          this.hasCloudShoes = false;
          this.jumpVz = 220;
          this.emit('save', this.lane, 410, 0, 'CLOUD SAVE!');
        } else {
          this.mistakes += 1;
          this.streak = 1;
          this.bellChain = 0;
          this.score = Math.max(0, this.score - 12);
          this.emit('bad', this.lane, 410, 12, 'SLIPPED!');
        }
      }
    }

    this.rows = this.rows.filter((r) => r.progress < 1.15);
  }

  botNextAction(rng: () => number): number | null {
    const next = this.rows.find((r) => !r.resolved);
    if (!next) return null;
    if (next.lanes[0] === 'chasm' || next.lanes[this.lane] === 'gap') {
      if (next.progress > 0.62 && this.jumpZ <= 2) {
        if (next.bellLane >= 0 && next.bellLane !== this.lane) return next.bellLane;
        return 3;
      }
    }
    const safeLanes = [0, 1, 2].filter((i) => next.lanes[i] === 'arch');
    if (safeLanes.length > 0 && (!safeLanes.includes(this.lane) || (next.bellLane >= 0 && safeLanes.includes(next.bellLane)))) {
      const target = next.bellLane >= 0 && safeLanes.includes(next.bellLane)
        ? next.bellLane
        : next.ribbonLane >= 0 && safeLanes.includes(next.ribbonLane)
          ? next.ribbonLane
          : safeLanes[0]!;
      return rng() > 0.12 ? target : Math.floor(rng() * 3);
    }
    if (next.bellLane === this.lane && next.progress > 0.65 && this.jumpZ <= 2) {
      return 3;
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      chasmsCleared: this.chasmsCleared,
      bellsRung: this.bellsRung,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const CELESTIAL_QILIN_DASH = defineTickGame<TickConfigBase, CelestialQilinDashSim>({
  meta: {
    id: 'celestial-qilin-dash',
    name: 'Celestial Qilin Dash',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Weave across shattered sky arches, Sky-Vault over chasms, and ring three-note bronze temple bells.',
    instructions: 'Steer onto intact marble arches, tap Sky-Vault to leap full-width chasms, and ring floating bronze bells in mid-air.',
    controls: 'Tap lanes (1–3 / ArrowLeft–Right) to weave; tap Vault (Space / ArrowUp / W) to leap chasms and ring bells.',
    displayOrder: 127,
    width: QILIN_W,
    height: QILIN_H,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [7750, 8150, 8475, 8700],
    params: {},
  },
  create: (seed, cfg) => new CelestialQilinDashSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 200 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
