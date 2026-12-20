import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const LEOPARD_W = 960;
export const LEOPARD_H = 560;
export const GRID_COLS = 7;
export const GRID_ROWS = 7;
const GEM_TYPES = 6; // 0=Claw, 1=Sun, 2=Fang, 3=Eye, 4=Moon, 5=Leaf

export type SpecialGem = 'none' | 'bomb' | 'idol';

export interface GemCell {
  kind: number;
  special: SpecialGem;
}

export class LeopardRelicHuntSim extends TickSimBase {
  private readonly rng: () => number;
  board: GemCell[] = []; // length 49 (row * 7 + col)

  floodLevel = 12; // 0..100 (100 = temple submerged -> ends round!)
  feverMs = 0;
  streak = 1;
  bestStreak = 1;
  cascades = 0;
  totalMatched = 0;
  idolsTriggered = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:leopard-relic-hunt:match3`);
    this.fillInitialBoard();
  }

  private randGem(): GemCell {
    return { kind: Math.floor(this.rng() * GEM_TYPES), special: 'none' };
  }

  private fillInitialBoard(): void {
    this.board = Array.from({ length: GRID_COLS * GRID_ROWS }, () => this.randGem());
    // Clear any immediate starting 3-in-a-row so the player earns matches!
    for (let pass = 0; pass < 4; pass += 1) {
      let changed = false;
      for (let r = 0; r < GRID_ROWS; r += 1) {
        for (let c = 0; c < GRID_COLS; c += 1) {
          const i = r * GRID_COLS + c;
          const k = this.board[i]!.kind;
          if (
            (c >= 2 && this.board[i - 1]!.kind === k && this.board[i - 2]!.kind === k) ||
            (r >= 2 && this.board[i - GRID_COLS]!.kind === k && this.board[i - 2 * GRID_COLS]!.kind === k)
          ) {
            this.board[i]!.kind = (k + 1 + Math.floor(this.rng() * (GEM_TYPES - 1))) % GEM_TYPES;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    this.ensurePlayableMove();
  }

  private findRuns(): Array<{ cells: number[]; len: number; kind: number }> {
    const runs: Array<{ cells: number[]; len: number; kind: number }> = [];
    // Horizontal
    for (let r = 0; r < GRID_ROWS; r += 1) {
      let c = 0;
      while (c < GRID_COLS) {
        const k = this.board[r * GRID_COLS + c]!.kind;
        let end = c + 1;
        while (end < GRID_COLS && this.board[r * GRID_COLS + end]!.kind === k) end += 1;
        const len = end - c;
        if (len >= 3) {
          const cells: number[] = [];
          for (let x = c; x < end; x += 1) cells.push(r * GRID_COLS + x);
          runs.push({ cells, len, kind: k });
        }
        c = end;
      }
    }
    // Vertical
    for (let c = 0; c < GRID_COLS; c += 1) {
      let r = 0;
      while (r < GRID_ROWS) {
        const k = this.board[r * GRID_COLS + c]!.kind;
        let end = r + 1;
        while (end < GRID_ROWS && this.board[end * GRID_COLS + c]!.kind === k) end += 1;
        const len = end - r;
        if (len >= 3) {
          const cells: number[] = [];
          for (let y = r; y < end; y += 1) cells.push(y * GRID_COLS + c);
          runs.push({ cells, len, kind: k });
        }
        r = end;
      }
    }
    return runs;
  }

  private applyGravityAndRefill(clearSet: Set<number>, spawnSpecialAt: Array<{ idx: number; kind: number; special: SpecialGem }>): void {
    const specialMap = new Map<number, GemCell>();
    for (const sp of spawnSpecialAt) {
      clearSet.delete(sp.idx);
      specialMap.set(sp.idx, { kind: sp.kind, special: sp.special });
    }

    for (let c = 0; c < GRID_COLS; c += 1) {
      const survivors: GemCell[] = [];
      for (let r = GRID_ROWS - 1; r >= 0; r -= 1) {
        const idx = r * GRID_COLS + c;
        if (specialMap.has(idx)) {
          survivors.push(specialMap.get(idx)!);
        } else if (!clearSet.has(idx)) {
          survivors.push(this.board[idx]!);
        }
      }
      let writeR = GRID_ROWS - 1;
      for (const gem of survivors) {
        this.board[writeR * GRID_COLS + c] = gem;
        writeR -= 1;
      }
      while (writeR >= 0) {
        this.board[writeR * GRID_COLS + c] = this.randGem();
        writeR -= 1;
      }
    }
  }

  private detonateExtra(seedIndices: Set<number>): void {
    const queue = [...seedIndices];
    const visited = new Set<number>(seedIndices);
    while (queue.length > 0) {
      const idx = queue.shift()!;
      const cell = this.board[idx];
      if (!cell) continue;
      if (cell.special === 'bomb') {
        const r = Math.floor(idx / GRID_COLS);
        const c = idx % GRID_COLS;
        for (let k = 0; k < GRID_COLS; k += 1) {
          const h = r * GRID_COLS + k;
          if (!visited.has(h)) { visited.add(h); queue.push(h); }
        }
        for (let k = 0; k < GRID_ROWS; k += 1) {
          const v = k * GRID_COLS + c;
          if (!visited.has(v)) { visited.add(v); queue.push(v); }
        }
        this.emit('clear', c, r, 60, 'SUN BLAST!');
      } else if (cell.special === 'idol') {
        this.idolsTriggered += 1;
        for (let i = 0; i < this.board.length; i += 1) {
          if (this.board[i]!.kind === cell.kind && !visited.has(i)) {
            visited.add(i);
            queue.push(i);
          }
        }
        this.emit('power', 3, 3, 120, 'CLAW IDOL!');
      }
    }
    for (const v of visited) seedIndices.add(v);
  }

  private findFirstValidSwap(): [number, number] | null {
    const dirs = [[0, 1], [1, 0]];
    for (let r = 0; r < GRID_ROWS; r += 1) {
      for (let c = 0; c < GRID_COLS; c += 1) {
        const a = r * GRID_COLS + c;
        for (const [dr, dc] of dirs) {
          const nr = r + dr!;
          const nc = c + dc!;
          if (nr >= GRID_ROWS || nc >= GRID_COLS) continue;
          const b = nr * GRID_COLS + nc;
          const ga = this.board[a]!;
          const gb = this.board[b]!;
          if (ga.special === 'idol' || gb.special === 'idol') return [a, b];
          this.board[a] = gb;
          this.board[b] = ga;
          const has = this.findRuns().length > 0;
          this.board[a] = ga;
          this.board[b] = gb;
          if (has) return [a, b];
        }
      }
    }
    return null;
  }

  private ensurePlayableMove(): void {
    if (this.findFirstValidSwap()) return;
    // Inject guaranteed horizontal match-after-swap at center row
    const k = this.board[21]!.kind;
    this.board[22]!.kind = k;
    this.board[24]!.kind = k;
  }

  /**
   * a: 0..48 (source cell index), x: 0=up, 1=right, 2=down, 3=left
   */
  input(a: number, x: number, _y: number): void {
    if (this.over || a < 0 || a >= GRID_COLS * GRID_ROWS || x < 0 || x > 3) return;
    const r = Math.floor(a / GRID_COLS);
    const c = a % GRID_COLS;
    const nr = r + (x === 0 ? -1 : x === 2 ? 1 : 0);
    const nc = c + (x === 1 ? 1 : x === 3 ? -1 : 0);
    if (nr < 0 || nr >= GRID_ROWS || nc < 0 || nc >= GRID_COLS) return;
    const b = nr * GRID_COLS + nc;

    const ga = this.board[a]!;
    const gb = this.board[b]!;

    // Claw Idol swapped with any gem clears all of target color!
    if (ga.special === 'idol' || gb.special === 'idol') {
      const targetKind = ga.special === 'idol' ? gb.kind : ga.kind;
      const wipe = new Set<number>([a, b]);
      for (let i = 0; i < this.board.length; i += 1) {
        if (this.board[i]!.kind === targetKind) wipe.add(i);
      }
      this.detonateExtra(wipe);
      this.applyGravityAndRefill(wipe, []);
      this.idolsTriggered += 1;
      const pts = wipe.size * 35 * this.streak;
      this.score += pts;
      this.floodLevel = Math.max(0, this.floodLevel - 18);
      this.emit('power', c, r, pts, `IDOL WIPE +${pts}`);
      this.resolveCascades(b);
      this.ensurePlayableMove();
      return;
    }

    // Attempt swap
    this.board[a] = gb;
    this.board[b] = ga;
    const initialRuns = this.findRuns();
    if (initialRuns.length === 0) {
      // Invalid swap reverts & wastes small flood surge
      this.board[a] = ga;
      this.board[b] = gb;
      this.streak = 1;
      this.floodLevel = Math.min(100, this.floodLevel + 4);
      this.emit('bad', c, r, 0, 'NO MATCH');
      if (this.floodLevel >= 100) this.end();
      return;
    }

    this.resolveCascades(b);
    this.ensurePlayableMove();
  }

  private resolveCascades(focusIdx: number): void {
    let chain = 0;
    for (;;) {
      const runs = this.findRuns();
      if (runs.length === 0) break;
      chain += 1;
      this.cascades += 1;
      const clearSet = new Set<number>();
      const specials: Array<{ idx: number; kind: number; special: SpecialGem }> = [];

      for (const run of runs) {
        for (const ci of run.cells) clearSet.add(ci);
        if (run.len >= 5) {
          const anchor = run.cells.includes(focusIdx) ? focusIdx : run.cells[2]!;
          specials.push({ idx: anchor, kind: run.kind, special: 'idol' });
        } else if (run.len === 4) {
          const anchor = run.cells.includes(focusIdx) ? focusIdx : run.cells[1]!;
          specials.push({ idx: anchor, kind: run.kind, special: 'bomb' });
        }
      }

      this.detonateExtra(clearSet);
      this.totalMatched += clearSet.size;
      this.streak = Math.min(6, this.streak + 1);
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (chain >= 3) this.feverMs = 5500;
      const mult = this.feverMs > 0 ? this.streak * 1.5 : this.streak;
      const pts = Math.round(clearSet.size * 24 * chain * mult);
      this.score += pts;
      this.floodLevel = Math.max(0, this.floodLevel - Math.min(18, clearSet.size * 1.6));
      this.emit(
        chain >= 2 ? 'clear' : 'score',
        focusIdx % GRID_COLS,
        Math.floor(focusIdx / GRID_COLS),
        pts,
        chain >= 2 ? `CASCADE x${chain}! +${pts}` : `+${pts}`,
      );

      this.applyGravityAndRefill(clearSet, specials);
      if (chain >= 8) break;
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.feverMs > 0) this.feverMs = Math.max(0, this.feverMs - ms);
    const floodRate = 2.1 + diff * 2.5;
    this.floodLevel = Math.min(100, this.floodLevel + floodRate * dt);
    if (this.floodLevel >= 100) {
      this.emit('bad', 3, 3, 0, 'FLOODED!');
      this.end();
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const swap = this.findFirstValidSwap();
    if (!swap) return null;
    const [a, b] = swap;
    const ar = Math.floor(a / GRID_COLS);
    const ac = a % GRID_COLS;
    const br = Math.floor(b / GRID_COLS);
    const bc = b % GRID_COLS;
    const dir = br < ar ? 0 : bc > ac ? 1 : br > ar ? 2 : 3;
    if (rng() < 0.05) return [Math.floor(rng() * 48), Math.floor(rng() * 4), 0];
    return [a, dir, 0];
  }

  summary(): Record<string, unknown> {
    return {
      totalMatched: this.totalMatched,
      cascades: this.cascades,
      idolsTriggered: this.idolsTriggered,
      floodLevel: Math.round(this.floodLevel),
      bestStreak: this.bestStreak,
    };
  }
}

export const LEOPARD_RELIC_HUNT = defineTickGame<TickConfigBase, LeopardRelicHuntSim>({
  meta: {
    id: 'leopard-relic-hunt',
    name: 'Leopard Relic Hunt',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: '7×7 Match-3 temple cascade blaster: swap carved relics for waterfall combos, Sun-Burst bombs, Claw Idols, and drain rising floodwaters.',
    instructions: 'Swap adjacent carved glyphs to match 3 or more! Match 4 for Sun-Burst Cross Bombs, 5 for Color-Wipe Claw Idols, and stop the basin from flooding 100%.',
    controls: 'Click two adjacent gems or swipe any gem toward its neighbor.',
    displayOrder: 101,
    width: LEOPARD_W,
    height: LEOPARD_H,
    inputBounds: { aMax: 48, xMax: 3, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 10,
    scorePercent: 28,
    targetScoreByFee: [74488, 82753, 86818, 95616],
    params: {},
  },
  create: (seed, cfg) => new LeopardRelicHuntSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 620 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
