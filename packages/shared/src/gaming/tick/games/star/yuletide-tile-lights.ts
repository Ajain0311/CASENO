import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const YULE_W = 960;
export const YULE_H = 560;
export const Y_SIZE = 6;

// Bitmask openings: 1=N, 2=E, 4=S, 8=W
const BASE_SHAPES = [5, 10, 3, 6, 12, 9, 7, 14] as const; // straights, elbows, tees

function rotateMask(mask: number, steps: number): number {
  let m = mask;
  for (let i = 0; i < (steps & 3); i++) {
    let nm = 0;
    if (m & 1) nm |= 2;
    if (m & 2) nm |= 4;
    if (m & 4) nm |= 8;
    if (m & 8) nm |= 1;
    m = nm;
  }
  return m;
}

export class YuletideTileLightsSim extends TickSimBase {
  private readonly rng: () => number;
  tiles: Array<{ shape: number; rot: number; powered: boolean }> = [];
  frost = 10; // 0..100 blizzard frost freeze tension
  circuitsCompleted = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:yuletide-lights:circuit`);
    this.initGrid();
  }

  private initGrid(): void {
    this.tiles = [];
    for (let i = 0; i < Y_SIZE * Y_SIZE; i++) {
      const shape = BASE_SHAPES[Math.floor(this.rng() * BASE_SHAPES.length)]!;
      const rot = Math.floor(this.rng() * 4);
      this.tiles.push({ shape, rot, powered: false });
    }
    this.recomputePower(false);
  }

  private maskOf(idx: number): number {
    const t = this.tiles[idx]!;
    return rotateMask(t.shape, t.rot);
  }

  private recomputePower(scoreOnConnect: boolean): boolean {
    for (const t of this.tiles) t.powered = false;
    const queue: number[] = [];
    for (let r = 0; r < Y_SIZE; r++) {
      const idx = r * Y_SIZE;
      if (this.maskOf(idx) & 8) { // West opening from left power bus
        this.tiles[idx]!.powered = true;
        queue.push(idx);
      }
    }
    let reachedEast = false;
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const r = Math.floor(cur / Y_SIZE), c = cur % Y_SIZE;
      const m = this.maskOf(cur);
      if (c === Y_SIZE - 1 && (m & 2)) reachedEast = true;

      const dirs: Array<[number, number, number, number]> = [
        [-1, 0, 1, 4],
        [0, 1, 2, 8],
        [1, 0, 4, 1],
        [0, -1, 8, 2],
      ];
      for (const [dr, dc, outBit, inBit] of dirs) {
        if (!(m & outBit)) continue;
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= Y_SIZE || nc < 0 || nc >= Y_SIZE) continue;
        const nIdx = nr * Y_SIZE + nc;
        if (!this.tiles[nIdx]!.powered && (this.maskOf(nIdx) & inBit)) {
          this.tiles[nIdx]!.powered = true;
          queue.push(nIdx);
        }
      }
    }

    if (reachedEast && scoreOnConnect) {
      const litCount = this.tiles.filter((t) => t.powered).length;
      this.circuitsCompleted += 1;
      this.streak = Math.min(6, this.streak + 1);
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const pts = (220 + litCount * 28) * this.streak;
      this.score += pts;
      this.frost = Math.max(0, this.frost - 28);
      this.emit('clear', YULE_W / 2, YULE_H / 2, pts, `CIRCUIT LIT! +${pts}`);
      // Refresh grid with a fresh layout!
      this.initGrid();
      return true;
    }
    return false;
  }

  /** a: cellIdx(0..35) rotates tile 90deg clockwise, x=1 triggers Melt Pulse */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (x === 1) {
      // Quick warm spark melts 8% frost and rotates a random edge-connected node
      this.frost = Math.max(0, this.frost - 8);
      this.score += 35;
      this.emit('power', YULE_W / 2, YULE_H / 2, 35, 'MELT SPARK!');
      return;
    }
    if (a < 0 || a >= Y_SIZE * Y_SIZE) return;
    const tile = this.tiles[a]!;
    tile.rot = (tile.rot + 1) & 3;
    const connected = this.recomputePower(true);
    if (!connected) {
      const lit = this.tiles.filter((t) => t.powered).length;
      const pts = 25 + lit * 4;
      this.score += pts;
      this.emit('hit', YULE_W / 2, YULE_H / 2, pts, `${lit} LIT`);
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.frost += (2.4 + diff * 3.0) * dt;
    if (this.frost >= 100) {
      this.frost = 100;
      this.emit('bad', YULE_W / 2, YULE_H / 2, 0, 'FROST FREEZE!');
      this.end();
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    // Rotate unpowered tiles touching powered frontier or leftmost bus to complete West -> East circuit
    const candidates: number[] = [];
    for (let i = 0; i < Y_SIZE * Y_SIZE; i++) {
      const c = i % Y_SIZE;
      if (this.tiles[i]!.powered && c === Y_SIZE - 1) candidates.push(i);
      else if (!this.tiles[i]!.powered && (c === 0 || (i > 0 && this.tiles[i - 1]!.powered))) candidates.push(i);
    }
    const pick = candidates.length > 0 ? candidates[Math.floor(rng() * candidates.length)]! : Math.floor(rng() * 36);
    return [pick, 0, 0];
  }

  summary(): Record<string, unknown> {
    return { circuitsCompleted: this.circuitsCompleted, frostLeft: Math.round(100 - this.frost), bestStreak: this.bestStreak };
  }
}

export const YULETIDE_TILE_LIGHTS = defineTickGame<TickConfigBase, YuletideTileLightsSim>({
  meta: {
    id: 'yuletide-tile-lights',
    name: 'Yuletide Tile Lights',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: '6×6 Holiday Wire Circuit Builder: rotate copper light wires bridging Left Bus to Right Finial before Blizzard Frost hits 100%.',
    instructions: 'Click/Tap any wire tile to rotate it 90°! Link energized Gold wires from Left Bus all the way to the Right Finial to melt Frost and surge points.',
    controls: 'Click/Tap wire tiles to rotate; Space triggers Melt Spark.',
    displayOrder: 156,
    width: YULE_W,
    height: YULE_H,
    inputBounds: { aMax: 35, xMax: 1, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [49937, 55852, 56787, 59686],
    params: {},
  },
  create: (seed, cfg) => new YuletideTileLightsSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 280 === 0 ? sim.botNextAction(rng) : null),
});
