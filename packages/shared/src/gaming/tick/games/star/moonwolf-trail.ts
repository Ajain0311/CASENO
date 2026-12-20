import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WOLF_W = 360;
export const WOLF_H = 480;
const GRID = 16; // 4x4
const INPUT_COOLDOWN_MS = 140;

function isAdjacent8(a: number, b: number): boolean {
  if (a === b) return false;
  const dr = Math.abs(Math.floor(a / 4) - Math.floor(b / 4));
  const dc = Math.abs((a % 4) - (b % 4));
  return dr <= 1 && dc <= 1;
}

export class MoonwolfTrailSim extends TickSimBase {
  private readonly rng: () => number;
  /** 0 = snow, 1..4 = lunar scent phase step */
  phases: number[] = [];
  /** 0 = solid, 1 = thin ice (cracks on step), 2 = broken chasm */
  ice: number[] = [];
  path: number[] = [];
  stepIndex = 0;
  wolfPos = 0;
  beaconPos = -1;

  gustCooldownMs = 3600;
  gustActiveMs = 0;
  beaconActiveMs = 0;

  streak = 1;
  bestStreak = 1;
  trailsCleared = 0;
  mistakes = 0;
  nextInputMs = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:moonwolf-trail`);
    this.wolfPos = Math.floor(this.rng() * GRID);
    this.buildTrail();
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private buildTrail(): void {
    const trailLen = this.trailsCleared >= 3 ? 4 : 3;
    this.phases = Array(GRID).fill(0);
    this.ice = Array(GRID).fill(0);
    this.stepIndex = 0;
    this.beaconPos = -1;

    // Build an adjacent non-repeating walk from wolfPos
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const route: number[] = [];
      const used = new Set<number>([this.wolfPos]);
      let cur = this.wolfPos;
      for (let s = 0; s < trailLen; s += 1) {
        const neighbors = seededShuffle(
          Array.from({ length: GRID }, (_, i) => i).filter((i) => !used.has(i) && isAdjacent8(cur, i)),
          this.rng,
        );
        if (neighbors.length === 0) break;
        cur = neighbors[0]!;
        used.add(cur);
        route.push(cur);
      }
      if (route.length === trailLen) {
        this.path = route;
        break;
      }
    }

    if (this.path.length < trailLen) {
      // Deterministic safe fallback walk from corner
      this.wolfPos = 0;
      this.path = trailLen === 4 ? [1, 5, 6, 10] : [1, 5, 9];
    }

    for (let i = 0; i < this.path.length; i += 1) {
      this.phases[this.path[i]!] = i + 1;
    }

    const others = seededShuffle(
      Array.from({ length: GRID }, (_, i) => i).filter((i) => i !== this.wolfPos && !this.path.includes(i)),
      this.rng,
    );

    const iceCount = Math.min(4, 1 + Math.floor(this.trailsCleared / 2));
    for (let i = 0; i < iceCount && i < others.length; i += 1) {
      this.ice[others[i]!] = 1;
    }

    // Spawn Aurora Beacon adjacent to wolf or mid-path periodically
    if (this.trailsCleared > 0 && this.trailsCleared % 2 === 1) {
      const adj = others.find((i) => isAdjacent8(this.wolfPos, i) && this.ice[i] === 0);
      if (adj !== undefined) this.beaconPos = adj;
    }
  }

  get expectedTile(): number {
    return this.path[this.stepIndex] ?? -1;
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a >= GRID || this.elapsedMs < this.nextInputMs) return;
    this.nextInputMs = this.elapsedMs + INPUT_COOLDOWN_MS;

    if (!isAdjacent8(this.wolfPos, a) || this.ice[a] === 2) {
      this.applyMistake(a, 'BLOCKED');
      return;
    }

    if (a === this.beaconPos) {
      this.beaconPos = -1;
      this.beaconActiveMs = 5000;
      this.gustActiveMs = 0;
      this.score += 40;
      this.emit('power', a, undefined, 40, 'AURORA +40');
      return;
    }

    if (a === this.expectedTile) {
      this.wolfPos = a;
      this.stepIndex += 1;
      const stepPts = 18 * this.streak;
      this.score += stepPts;
      this.emit('step', a, undefined, stepPts, `+${stepPts}`);

      if (this.stepIndex >= this.path.length) {
        this.trailsCleared += 1;
        this.streak = Math.min(5, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const bonus = (35 + this.path.length * 12) * this.streak;
        this.score += bonus;
        this.emit('clear', a, undefined, bonus, `HOWL +${bonus}`);
        this.buildTrail();
      }
      return;
    }

    if (this.ice[a] === 1) {
      this.ice[a] = 2; // Breaks into chasm
    }
    this.applyMistake(a, 'OFF SCENT');
  }

  private applyMistake(tile: number, label: string): void {
    this.score = Math.max(0, this.score - 10);
    this.mistakes += 1;
    this.streak = 1;
    this.emit('bad', tile, undefined, 10, label);
  }

  protected override update(ms: number): void {
    if (this.beaconActiveMs > 0) {
      this.beaconActiveMs = Math.max(0, this.beaconActiveMs - ms);
      return;
    }
    if (this.gustActiveMs > 0) {
      this.gustActiveMs = Math.max(0, this.gustActiveMs - ms);
      return;
    }
    this.gustCooldownMs -= ms;
    if (this.gustCooldownMs <= 0) {
      this.gustActiveMs = 1150;
      this.gustCooldownMs = Math.max(2200, 4200 - this.trailsCleared * 160);
      this.emit('gust', 180, 240);
    }
  }

  botNextAction(rng: () => number): number | null {
    if (this.elapsedMs < this.nextInputMs) return null;
    if (this.beaconPos >= 0 && isAdjacent8(this.wolfPos, this.beaconPos) && rng() > 0.35) {
      return this.beaconPos;
    }
    const target = this.expectedTile;
    if (target < 0) return null;
    if (isAdjacent8(this.wolfPos, target)) {
      return rng() > 0.08 ? target : Math.floor(rng() * GRID);
    }
    // BFS to find shortest safe path to expectedTile
    const queue: { pos: number; first: number }[] = [{ pos: this.wolfPos, first: -1 }];
    const visited = new Set<number>([this.wolfPos]);
    for (let q = 0; q < queue.length; q += 1) {
      const cur = queue[q]!;
      if (cur.pos === target) return cur.first;
      for (let i = 0; i < GRID; i += 1) {
        if (!visited.has(i) && this.ice[i] !== 2 && isAdjacent8(cur.pos, i)) {
          visited.add(i);
          queue.push({ pos: i, first: cur.first < 0 ? i : cur.first });
        }
      }
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      trailsCleared: this.trailsCleared,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const MOONWOLF_TRAIL = defineTickGame<TickConfigBase, MoonwolfTrailSim>({
  meta: {
    id: 'moonwolf-trail',
    name: 'Moonwolf Trail',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Lead Rime across a snowy ridge by stepping along adjacent lunar scent prints before frost gusts dim the path.',
    instructions: 'Step to adjacent glowing paw prints in ascending lunar phase order (1 → 2 → 3 → 4). Grab Aurora Beacons to clear snow gusts.',
    controls: 'Tap adjacent tiles (or use Arrow keys / WASD / 1–9, Q–U) to navigate.',
    displayOrder: 102,
    width: WOLF_W,
    height: WOLF_H,
    inputBounds: { aMax: 15, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [10400, 11400, 12550, 13450],
    params: {},
  },
  create: (seed, cfg) => new MoonwolfTrailSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 420 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
