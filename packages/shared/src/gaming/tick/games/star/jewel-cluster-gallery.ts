import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const JCG_W = 960;
export const JCG_H = 560;
export const JCG_COLS = 6;
export const JCG_ROWS = 12;

export class JewelClusterGallerySim extends TickSimBase {
  private readonly rng: () => number;
  grid: number[] = new Array(JCG_ROWS * JCG_COLS).fill(0);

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
    this.rng = createSeededRng(`${seed}:jewel-cluster-gallery:matrix`);
    for (let r = JCG_ROWS - 2; r < JCG_ROWS; r++) {
      for (let c = 0; c < JCG_COLS; c++) this.grid[r * JCG_COLS + c] = 1 + Math.floor(this.rng() * 4);
    }
    this.resolveCascades(false);
    this.spawnPair();
  }

  private spawnPair(): boolean {
    this.pairCol = 2; this.pairRow = 1; this.pairOrientation = 0;
    this.pairA = 1 + Math.floor(this.rng() * 4);
    this.pairB = 1 + Math.floor(this.rng() * 4);
    return this.grid[1 * JCG_COLS + 2] === 0 && this.grid[1 * JCG_COLS + 3] === 0;
  }

  private secondOffset(ori = this.pairOrientation): [number, number] {
    if (ori === 0) return [0, 1];
    if (ori === 1) return [1, 0];
    if (ori === 2) return [0, -1];
    return [-1, 0];
  }

  private canPlace(row: number, col: number, ori: number): boolean {
    if (col < 0 || col >= JCG_COLS || row < 0 || row >= JCG_ROWS) return false;
    if (this.grid[row * JCG_COLS + col] !== 0) return false;
    const [dr, dc] = this.secondOffset(ori);
    const r2 = row + dr, c2 = col + dc;
    if (c2 < 0 || c2 >= JCG_COLS || r2 < 0 || r2 >= JCG_ROWS) return false;
    return this.grid[r2 * JCG_COLS + c2] === 0;
  }

  private applyGravity(): void {
    for (let c = 0; c < JCG_COLS; c++) {
      let writeR = JCG_ROWS - 1;
      for (let r = JCG_ROWS - 1; r >= 0; r--) {
        const v = this.grid[r * JCG_COLS + c]!;
        if (v !== 0) { this.grid[r * JCG_COLS + c] = 0; this.grid[writeR * JCG_COLS + c] = v; writeR -= 1; }
      }
    }
  }

  private resolveCascades(scoreIt: boolean): void {
    let chain = 0;
    while (true) {
      this.applyGravity();
      const visited = new Uint8Array(JCG_ROWS * JCG_COLS);
      const toClear: number[] = [];
      for (let i = 0; i < JCG_ROWS * JCG_COLS; i++) {
        const colVal = this.grid[i]!;
        if (colVal === 0 || visited[i]) continue;
        const comp: number[] = [];
        const q = [i]; visited[i] = 1;
        while (q.length > 0) {
          const cur = q.shift()!;
          comp.push(cur);
          const r = Math.floor(cur / JCG_COLS), c = cur % JCG_COLS;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= JCG_ROWS || nc < 0 || nc >= JCG_COLS) continue;
            const ni = nr * JCG_COLS + nc;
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
        this.emit(chain >= 2 ? 'clear' : 'score', JCG_W / 2, JCG_H / 2, pts, chain >= 2 ? `ROYAL CHAIN x${chain}! +${pts}` : `SHATTER +${pts}`);
      }
    }
  }

  private lockAndAdvance(): void {
    const [dr, dc] = this.secondOffset();
    const r1 = this.pairRow, c1 = this.pairCol;
    const r2 = r1 + dr, c2 = c1 + dc;
    if (r1 >= 0 && r1 < JCG_ROWS) this.grid[r1 * JCG_COLS + c1] = this.pairA;
    if (r2 >= 0 && r2 < JCG_ROWS) this.grid[r2 * JCG_COLS + c2] = this.pairB;
    this.resolveCascades(true);
    if (!this.spawnPair()) { this.emit('bad', JCG_W / 2, 80, 0, 'VAULT OVERFLOW!'); this.end(); }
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
    let wantCol = -1, lowestTop = -1, lowestCol = (this.pairA + this.pairB) % JCG_COLS;
    for (let c = 0; c < JCG_COLS; c++) {
      let topR = JCG_ROWS;
      for (let r = 0; r < JCG_ROWS; r++) {
        const v = this.grid[r * JCG_COLS + c]!;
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

export const JEWEL_CLUSTER_GALLERY = defineTickGame<TickConfigBase, JewelClusterGallerySim>({
  meta: {
    id: 'jewel-cluster-gallery',
    name: 'Jewel Cluster Gallery',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Royal 6×12 Jewel Vault Cascade: link 4+ Rubies, Sapphires, Emeralds & Topazes to ignite chain cascades.',
    instructions: 'Slide pairs with A/D (or tap sides), rotate with W/Up, and press Space/Down to Hard-Slam into 4+ Gem Clusters!',
    controls: 'A/D or Left/Right move; W/Up rotates; Space/Down slams down.',
    displayOrder: 175,
    width: JCG_W,
    height: JCG_H,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 16,
    targetScoreByFee: [10136, 12385, 13493, 15020],
    params: {},
  },
  create: (seed, cfg) => new JewelClusterGallerySim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
