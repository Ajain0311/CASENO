import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface GemSwapConfig extends TickConfigBase {
  colors: number;
  gemPoints: number;
  lineGemBonus: number;
  novaGemBonus: number;
}

export const GEM_SWAP_N = 8;
/** Special gem kinds: row-clearing line, column-clearing line, colour-clearing nova. */
export const GEM_SWAP_NONE = 0;
export const GEM_SWAP_ROW = 1;
export const GEM_SWAP_COL = 2;
export const GEM_SWAP_NOVA = 3;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/** Cosmetic snapshot of one cascade stage for client animation (never read by the rules). */
export interface GemSwapFrame {
  gems: number[];
  special: number[];
  ids: number[];
  /** Cells (in this frame) that disappear before the next frame. */
  cleared: number[];
}

/**
 * Match-3 on an 8×8 board. Input: x = cell, a = direction (0 up, 1 right, 2 down, 3 left).
 * A swap is kept only if it makes a line of 3+ (or involves a nova gem). Cascades resolve
 * instantly with seeded refills; 4-in-a-line makes a line gem, 5+ makes a nova gem.
 * When no move is left, the board is reshuffled deterministically.
 */
export class GemSwapSim extends TickSimBase {
  gems: number[] = [];
  special: number[] = [];
  ids: number[] = [];
  moves = 0;
  bestCascade = 0;
  specialsMade = 0;
  shuffles = 0;
  /** Cosmetic cascade frames of the last accepted move; `moveNo` bumps on every change. */
  frames: GemSwapFrame[] = [];
  moveNo = 0;
  private nextId = 1;
  private readonly rng: () => number;
  private readonly nColors: number;

  constructor(seed: string, private readonly cfg: GemSwapConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:gem-swap`);
    this.nColors = cfg.colors;
    this.fillFresh();
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private fillFresh(): void {
    const N = GEM_SWAP_N;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      this.gems = new Array(N * N).fill(0);
      this.special = new Array(N * N).fill(0);
      this.ids = new Array(N * N).fill(0);
      for (let i = 0; i < N * N; i += 1) {
        const x = i % N;
        const y = Math.floor(i / N);
        const banned = new Set<number>();
        if (x >= 2 && this.gems[i - 1] === this.gems[i - 2]) banned.add(this.gems[i - 1]!);
        if (y >= 2 && this.gems[i - N] === this.gems[i - 2 * N]) banned.add(this.gems[i - N]!);
        const opts: number[] = [];
        for (let c = 0; c < this.nColors; c += 1) if (!banned.has(c)) opts.push(c);
        this.gems[i] = opts[this.rand(opts.length)]!;
        this.ids[i] = this.nextId++;
      }
      if (this.hasMove()) return;
    }
  }

  private runAt(g: number[], i: number): boolean {
    const N = GEM_SWAP_N;
    const c = g[i]!;
    const x = i % N;
    const y = Math.floor(i / N);
    let h = 1;
    for (let k = x - 1; k >= 0 && g[y * N + k] === c; k -= 1) h += 1;
    for (let k = x + 1; k < N && g[y * N + k] === c; k += 1) h += 1;
    if (h >= 3) return true;
    let v = 1;
    for (let k = y - 1; k >= 0 && g[k * N + x] === c; k -= 1) v += 1;
    for (let k = y + 1; k < N && g[k * N + x] === c; k += 1) v += 1;
    return v >= 3;
  }

  neighbor(i: number, dir: number): number {
    const N = GEM_SWAP_N;
    const x = (i % N) + DX[dir]!;
    const y = Math.floor(i / N) + DY[dir]!;
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  }

  /** True if swapping cell i toward `dir` would be accepted. */
  isValidSwap(i: number, dir: number): boolean {
    const j = this.neighbor(i, dir);
    if (j < 0 || i < 0 || i >= GEM_SWAP_N * GEM_SWAP_N) return false;
    if (this.special[i] === GEM_SWAP_NOVA || this.special[j] === GEM_SWAP_NOVA) return true;
    if (this.gems[i] === this.gems[j]) return false;
    const g = this.gems;
    const a = g[i]!;
    g[i] = g[j]!;
    g[j] = a;
    const ok = this.runAt(g, i) || this.runAt(g, j);
    g[j] = g[i]!;
    g[i] = a;
    return ok;
  }

  hasMove(): boolean {
    for (let i = 0; i < GEM_SWAP_N * GEM_SWAP_N; i += 1) {
      if (this.isValidSwap(i, 1) || this.isValidSwap(i, 2)) return true;
    }
    return false;
  }

  private snapshot(cleared: number[]): GemSwapFrame {
    return { gems: [...this.gems], special: [...this.special], ids: [...this.ids], cleared };
  }

  input(a: number, x: number): void {
    if (this.over || a < 0 || a > 3 || x < 0 || x >= GEM_SWAP_N * GEM_SWAP_N) return;
    const j = this.neighbor(x, a);
    if (j < 0) return;
    if (!this.isValidSwap(x, a)) {
      this.emit('invalid', x, j);
      return;
    }
    const swap = (p: number, q: number) => {
      for (const arr of [this.gems, this.special, this.ids]) {
        const t = arr[p]!;
        arr[p] = arr[q]!;
        arr[q] = t;
      }
    };
    swap(x, j);
    this.moves += 1;
    this.frames = [];
    this.emit('swap', x, j);

    let level = 0;
    let removed = new Set<number>();
    let creates = new Map<number, number>();
    const novaI = this.special[j] === GEM_SWAP_NOVA ? j : this.special[x] === GEM_SWAP_NOVA ? x : -1;
    if (novaI >= 0) {
      const other = novaI === j ? x : j;
      const both = this.special[other] === GEM_SWAP_NOVA;
      const color = this.gems[other]!;
      removed.add(novaI);
      for (let i = 0; i < this.gems.length; i += 1) if (both || this.gems[i] === color) removed.add(i);
      this.emit('nova', novaI, color);
    } else {
      ({ removed, creates } = this.findMatches([x, j]));
    }
    while (removed.size > 0 && level < 50) {
      level += 1;
      this.expandSpecials(removed, creates);
      for (const c of creates.keys()) removed.delete(c);
      this.frames.push(this.snapshot([...removed]));
      const gain = removed.size * this.cfg.gemPoints * level;
      let bonus = 0;
      for (const [c, kind] of creates) {
        this.special[c] = kind;
        this.specialsMade += 1;
        bonus += kind === GEM_SWAP_NOVA ? this.cfg.novaGemBonus : this.cfg.lineGemBonus;
        this.emit('special', c, kind);
      }
      this.score += gain + bonus;
      this.emit('clear', level, removed.size, gain + bonus);
      for (const i of removed) this.emit('gem', i, this.gems[i]);
      this.collapse(removed);
      ({ removed, creates } = this.findMatches([]));
    }
    this.bestCascade = Math.max(this.bestCascade, level);
    if (level >= 3) this.emit('cascade', level);
    if (!this.hasMove()) this.reshuffle();
    this.frames.push(this.snapshot([]));
    this.moveNo += 1;
  }

  /** Lines of 3+; runs of 4 create a line gem and 5+ a nova (at a preferred cell, if inside the run). */
  private findMatches(prefer: number[]): { removed: Set<number>; creates: Map<number, number> } {
    const N = GEM_SWAP_N;
    const removed = new Set<number>();
    const creates = new Map<number, number>();
    for (let horiz = 0; horiz < 2; horiz += 1) {
      for (let line = 0; line < N; line += 1) {
        let k = 0;
        while (k < N) {
          const at = (q: number) => (horiz ? line * N + q : q * N + line);
          const c = this.gems[at(k)]!;
          let e = k + 1;
          while (e < N && this.gems[at(e)] === c) e += 1;
          const len = e - k;
          if (len >= 3) {
            const cells: number[] = [];
            for (let q = k; q < e; q += 1) cells.push(at(q));
            for (const cell of cells) removed.add(cell);
            if (len >= 4) {
              const spot = cells.find((cell) => prefer.includes(cell) && !creates.has(cell)) ?? cells[1]!;
              if (!creates.has(spot) && this.special[spot] === GEM_SWAP_NONE) {
                creates.set(spot, len >= 5 ? GEM_SWAP_NOVA : horiz ? GEM_SWAP_ROW : GEM_SWAP_COL);
              }
            }
          }
          k = e;
        }
      }
    }
    return { removed, creates };
  }

  /** Specials caught in a clear fire: line gems clear their row/column, novas their colour. */
  private expandSpecials(removed: Set<number>, creates: Map<number, number>): void {
    const N = GEM_SWAP_N;
    const queue = [...removed];
    const fired = new Set<number>();
    while (queue.length > 0) {
      const i = queue.shift()!;
      const sp = this.special[i]!;
      if (sp === GEM_SWAP_NONE || fired.has(i) || creates.has(i)) continue;
      fired.add(i);
      const add = (c: number) => {
        if (!removed.has(c)) {
          removed.add(c);
          queue.push(c);
        }
      };
      if (sp === GEM_SWAP_ROW) {
        const y = Math.floor(i / N);
        for (let x = 0; x < N; x += 1) add(y * N + x);
        this.emit('line', 0, y);
      } else if (sp === GEM_SWAP_COL) {
        const x = i % N;
        for (let y = 0; y < N; y += 1) add(y * N + x);
        this.emit('line', 1, x);
      } else if (sp === GEM_SWAP_NOVA) {
        const color = this.gems[i]!;
        for (let c = 0; c < N * N; c += 1) if (this.gems[c] === color) add(c);
        this.emit('nova', i, color);
      }
    }
  }

  private collapse(removed: Set<number>): void {
    const N = GEM_SWAP_N;
    for (let x = 0; x < N; x += 1) {
      const keepG: number[] = [];
      const keepS: number[] = [];
      const keepI: number[] = [];
      for (let y = N - 1; y >= 0; y -= 1) {
        const i = y * N + x;
        if (removed.has(i)) continue;
        keepG.push(this.gems[i]!);
        keepS.push(this.special[i]!);
        keepI.push(this.ids[i]!);
      }
      for (let y = N - 1, k = 0; y >= 0; y -= 1, k += 1) {
        const i = y * N + x;
        if (k < keepG.length) {
          this.gems[i] = keepG[k]!;
          this.special[i] = keepS[k]!;
          this.ids[i] = keepI[k]!;
        } else {
          this.gems[i] = this.rand(this.nColors);
          this.special[i] = GEM_SWAP_NONE;
          this.ids[i] = this.nextId++;
        }
      }
    }
  }

  private reshuffle(): void {
    const N = GEM_SWAP_N;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const order = Array.from({ length: N * N }, (_, i) => i);
      for (let k = order.length - 1; k > 0; k -= 1) {
        const r = this.rand(k + 1);
        const t = order[k]!;
        order[k] = order[r]!;
        order[r] = t;
      }
      const g = order.map((o) => this.gems[o]!);
      const s = order.map((o) => this.special[o]!);
      const ids = order.map((o) => this.ids[o]!);
      let clean = true;
      for (let i = 0; i < N * N && clean; i += 1) if (this.runAt(g, i)) clean = false;
      if (!clean) continue;
      this.gems = g;
      this.special = s;
      this.ids = ids;
      if (this.hasMove()) {
        this.shuffles += 1;
        this.emit('shuffle');
        return;
      }
    }
    this.fillFresh();
    this.shuffles += 1;
    this.emit('shuffle');
  }

  summary(): Record<string, unknown> {
    return { moves: this.moves, bestCascade: this.bestCascade, specials: this.specialsMade, shuffles: this.shuffles };
  }
}

const gemSwapMemo = new WeakMap<GemSwapSim, { nextAt: number }>();

export const GEM_SWAP = defineTickGame<GemSwapConfig, GemSwapSim>({
  meta: {
    id: 'gem-swap',
    name: 'Gem Swap',
    category: 'puzzle',
    description: 'Swap neighbouring gems to line up three or more. Chain cascades, forge line gems from four and nova gems from five.',
    instructions:
      'Drag a gem onto a neighbour (or tap one gem, then the neighbour) to swap them. A swap only counts if it lines up 3+ gems of one colour. Cleared gems score points that multiply with each cascade. Four in a line forges a line gem that clears its row or column; five forges a nova gem that clears every gem of the colour you swap it with.',
    controls: 'Drag or tap two neighbouring gems; keyboard: arrows to move, Space to pick, arrow to swap.',
    displayOrder: 24,
    engineVersion: '1.0.0',
    width: 480,
    height: 600,
    inputBounds: { aMax: 3, xMax: GEM_SWAP_N * GEM_SWAP_N - 1, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [5620, 6390, 6816, 8340],
    params: {
      colors: { kind: 'int', min: 5, max: 7, def: 6, label: 'Gem colours' },
      gemPoints: { kind: 'int', min: 1, max: 100, def: 10, label: 'Points per gem (× cascade level)' },
      lineGemBonus: { kind: 'int', min: 0, max: 500, def: 40, label: 'Bonus for forging a line gem' },
      novaGemBonus: { kind: 'int', min: 0, max: 1000, def: 120, label: 'Bonus for forging a nova gem' },
    },
  },
  create: (seed, cfg) => new GemSwapSim(seed, cfg),
  bot: (sim, rng) => {
    let m = gemSwapMemo.get(sim);
    if (!m) {
      m = { nextAt: 1500 };
      gemSwapMemo.set(sim, m);
    }
    if (sim.elapsedMs < m.nextAt) return null;
    // A casual player spots some valid swap, preferring specials and bigger lines a bit.
    const opts: [number, number, number][] = [];
    for (let i = 0; i < GEM_SWAP_N * GEM_SWAP_N; i += 1) {
      for (const d of [1, 2]) {
        if (!sim.isValidSwap(i, d)) continue;
        const j = sim.neighbor(i, d);
        let w = 1;
        if (sim.special[i] === GEM_SWAP_NOVA || sim.special[j] === GEM_SWAP_NOVA) w = 4;
        else if (sim.special[i] || sim.special[j]) w = 2;
        opts.push([i, d, w]);
      }
    }
    m.nextAt = sim.elapsedMs + Math.round(1500 + rng() * 1700);
    if (opts.length === 0) return null;
    const total = opts.reduce((s, o) => s + o[2], 0);
    let r = rng() * total;
    for (const o of opts) {
      r -= o[2];
      if (r < 0) return [o[1], o[0]];
    }
    return [opts[0]![1], opts[0]![0]];
  },
});
