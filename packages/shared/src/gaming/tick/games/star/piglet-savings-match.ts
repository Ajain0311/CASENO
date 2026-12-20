import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const PSM_W = 960;
export const PSM_H = 560;
export const PSM_COLS = 6;
export const PSM_ROWS = 12;

export class PigletSavingsMatchSim extends TickSimBase {
  private readonly rng: () => number;
  grid: number[] = new Array(PSM_ROWS * PSM_COLS).fill(0);

  pairCol = 2;
  pairRow = 0;
  pairOrientation = 0;
  pairA = 1;
  pairB = 2;

  dropCdMs = 450;
  clears = 0;
  chains = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:piglet-savings:matrix`);
    for (let r = PSM_ROWS - 2; r < PSM_ROWS; r++) {
      for (let c = 0; c < PSM_COLS; c++) this.grid[r * PSM_COLS + c] = 1 + Math.floor(this.rng() * 4);
    }
    this.resolveCascades(false);
    this.spawnPair();
  }

  private spawnPair(): boolean {
    this.pairCol = 2; this.pairRow = 1; this.pairOrientation = 0;
    this.pairA = 1 + Math.floor(this.rng() * 4);
    this.pairB = 1 + Math.floor(this.rng() * 4);
    return this.grid[1 * PSM_COLS + 2] === 0 && this.grid[1 * PSM_COLS + 3] === 0;
  }

  private secondOffset(ori = this.pairOrientation): [number, number] {
    if (ori === 0) return [0, 1];
    if (ori === 1) return [1, 0];
    if (ori === 2) return [0, -1];
    return [-1, 0];
  }

  private canPlace(row: number, col: number, ori: number): boolean {
    if (col < 0 || col >= PSM_COLS || row < 0 || row >= PSM_ROWS) return false;
    if (this.grid[row * PSM_COLS + col] !== 0) return false;
    const [dr, dc] = this.secondOffset(ori);
    const r2 = row + dr, c2 = col + dc;
    if (c2 < 0 || c2 >= PSM_COLS || r2 < 0 || r2 >= PSM_ROWS) return false;
    return this.grid[r2 * PSM_COLS + c2] === 0;
  }

  private applyGravity(): void {
    for (let c = 0; c < PSM_COLS; c++) {
      let writeR = PSM_ROWS - 1;
      for (let r = PSM_ROWS - 1; r >= 0; r--) {
        const v = this.grid[r * PSM_COLS + c]!;
        if (v !== 0) { this.grid[r * PSM_COLS + c] = 0; this.grid[writeR * PSM_COLS + c] = v; writeR -= 1; }
      }
    }
  }

  private resolveCascades(scoreIt: boolean): void {
    let chain = 0;
    while (true) {
      this.applyGravity();
      const visited = new Uint8Array(PSM_ROWS * PSM_COLS);
      const toClear: number[] = [];
      for (let i = 0; i < PSM_ROWS * PSM_COLS; i++) {
        const colVal = this.grid[i]!;
        if (colVal === 0 || visited[i]) continue;
        const comp: number[] = [];
        const q = [i]; visited[i] = 1;
        while (q.length > 0) {
          const cur = q.shift()!;
          comp.push(cur);
          const r = Math.floor(cur / PSM_COLS), c = cur % PSM_COLS;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= PSM_ROWS || nc < 0 || nc >= PSM_COLS) continue;
            const ni = nr * PSM_COLS + nc;
            if (!visited[ni] && this.grid[ni] === colVal) { visited[ni] = 1; q.push(ni); }
          }
        }
        if (comp.length >= 4) toClear.push(...comp);
      }
      if (toClear.length === 0) break;
      chain += 1;
      for (const idx of toClear) this.grid[idx] = 0;
      if (scoreIt) {
        this.clears += toClear.length; this.chains += 1;
        this.streak = Math.min(6, Math.max(this.streak, chain)); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = toClear.length * (54 + (this.pairA + this.pairB) * 3) * chain;
        this.score += pts;
        this.emit(chain >= 2 ? 'clear' : 'score', PSM_W / 2, PSM_H / 2, pts, chain >= 2 ? `BANK CHAIN x${chain}! +${pts}` : `SAVED +${pts}`);
      }
    }
  }

  private lockAndAdvance(): void {
    const [dr, dc] = this.secondOffset();
    const r1 = this.pairRow, c1 = this.pairCol;
    const r2 = r1 + dr, c2 = c1 + dc;
    if (r1 >= 0 && r1 < PSM_ROWS) this.grid[r1 * PSM_COLS + c1] = this.pairA;
    if (r2 >= 0 && r2 < PSM_ROWS) this.grid[r2 * PSM_COLS + c2] = this.pairB;
    this.resolveCascades(true);
    if (!this.spawnPair()) { this.emit('bad', PSM_W / 2, 80, 0, 'BANK FULL!'); this.end(); }
  }

  /** a: 0=moveLeft, 1=moveRight, 2=rotate, 3=hardDrop */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.canPlace(this.pairRow, this.pairCol - 1, this.pairOrientation)) this.pairCol -= 1;
    else if (a === 1 && this.canPlace(this.pairRow, this.pairCol + 1, this.pairOrientation)) this.pairCol += 1;
    else if (a === 2) {
      const nextOri = (this.pairOrientation + 1) & 3;
      if (this.canPlace(this.pairRow, this.pairCol, nextOri)) this.pairOrientation = nextOri;
      else if (this.canPlace(this.pairRow, this.pairCol - 1, nextOri)) { this.pairCol -= 1; this.pairOrientation = nextOri; }
    } else if (a === 3) {
      let dropped = 0;
      while (this.canPlace(this.pairRow + 1, this.pairCol, this.pairOrientation)) { this.pairRow += 1; dropped += 1; }
      this.score += dropped + this.pairA + this.pairB;
      this.lockAndAdvance();
    }
  }

  protected override update(ms: number): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.dropCdMs -= ms;
    if (this.dropCdMs <= 0) {
      this.dropCdMs = Math.max(240, 560 - diff * 280);
      if (this.canPlace(this.pairRow + 1, this.pairCol, this.pairOrientation)) this.pairRow += 1;
      else this.lockAndAdvance();
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    let wantCol = -1, lowestTop = -1, lowestCol = (this.pairA + this.pairB) % PSM_COLS;
    for (let c = 0; c < PSM_COLS; c++) {
      let topR = PSM_ROWS;
      for (let r = 0; r < PSM_ROWS; r++) {
        const v = this.grid[r * PSM_COLS + c]!;
        if (v !== 0) { topR = r; if (v === this.pairA || v === this.pairB) wantCol = c; break; }
      }
      if (topR > lowestTop) { lowestTop = topR; lowestCol = c; }
    }
    if (wantCol < 0) wantCol = lowestCol;
    if (this.pairCol < wantCol) return [1];
    if (this.pairCol > wantCol) return [0];
    if (rng() < 0.25) return [2];
    if (rng() < 0.72) return [3];
    return null;
  }

  summary(): Record<string, unknown> {
    return { clears: this.clears, chains: this.chains, bestStreak: this.bestStreak };
  }
}

export const PIGLET_SAVINGS_MATCH = defineTickGame<TickConfigBase, PigletSavingsMatchSim>({
  meta: {
    id: 'piglet-savings-match',
    name: 'Piglet Savings Match',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Treasury 6×12 Coin Bank Matrix: link 4+ Piggy Coins, Notes, Bars & Crowns for multi-step gravity jackpots.',
    instructions: 'Slide pairs with A/D (or tap sides), rotate with W/Up, and press Space/Down to Slam 4+ Savings Clusters!',
    controls: 'A/D or Left/Right move; W/Up rotates; Space/Down slams down.',
    displayOrder: 186,
    width: PSM_W,
    height: PSM_H,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 16,
    targetScoreByFee: [10653, 14621, 16110, 19598],
    params: {},
  },
  create: (seed, cfg) => new PigletSavingsMatchSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
