import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface SudokuSprintConfig extends TickConfigBase {
  startClues: number;
  minClues: number;
  clueStep: number;
  correctPoints: number;
  wrongPenalty: number;
  unitBonus: number;
  solveBonus: number;
  maxMistakes: number;
}

/** Pause between boards (ms) so the client can celebrate / reset; inputs are ignored meanwhile. */
export const SUDOKU_SPRINT_BREAK_MS = 1600;

const ALL = 0x3fe; // bits 1..9
const POP: number[] = [];
for (let i = 0; i < 1024; i += 1) {
  let c = 0;
  for (let v = i; v; v &= v - 1) c += 1;
  POP.push(c);
}
const ROW = (i: number) => Math.floor(i / 9);
const COL = (i: number) => i % 9;
const BOX = (i: number) => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);

/** The 27 units (9 rows, 9 columns, 9 boxes) as cell index lists. */
export const SUDOKU_SPRINT_UNITS: number[][] = (() => {
  const u: number[][] = [];
  for (let r = 0; r < 9; r += 1) u.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c += 1) u.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let b = 0; b < 9; b += 1) {
    const br = Math.floor(b / 3) * 3;
    const bc = (b % 3) * 3;
    u.push(Array.from({ length: 9 }, (_, k) => (br + Math.floor(k / 3)) * 9 + bc + (k % 3)));
  }
  return u;
})();

/** Bitmask of digits still legal in cell `i` of `g` (bit d set = digit d allowed). */
export function sudokuSprintCandidates(g: readonly number[], i: number): number {
  const r = ROW(i);
  const c = COL(i);
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  let used = 0;
  for (let k = 0; k < 9; k += 1) {
    used |= 1 << g[r * 9 + k]!;
    used |= 1 << g[k * 9 + c]!;
    used |= 1 << g[(br + Math.floor(k / 3)) * 9 + bc + (k % 3)]!;
  }
  return ALL & ~used;
}

/**
 * Counts solutions up to `limit` with an MRV backtracking search. Work is bounded by a node
 * budget; returns -1 when the budget is exhausted (treated as "not provably unique").
 */
function countSolutions(g: number[], limit: number, budget: { n: number }): number {
  let best = -1;
  let bestMask = 0;
  let bestCount = 10;
  for (let i = 0; i < 81; i += 1) {
    if (g[i] !== 0) continue;
    const m = sudokuSprintCandidates(g, i);
    const c = POP[m]!;
    if (c === 0) return 0;
    if (c < bestCount) {
      bestCount = c;
      best = i;
      bestMask = m;
      if (c === 1) break;
    }
  }
  if (best < 0) return 1;
  let total = 0;
  for (let d = 1; d <= 9; d += 1) {
    if (!(bestMask & (1 << d))) continue;
    if (--budget.n < 0) return -1;
    g[best] = d;
    const r = countSolutions(g, limit - total, budget);
    g[best] = 0;
    if (r < 0) return -1;
    total += r;
    if (total >= limit) return total;
  }
  return total;
}

function fillGrid(g: number[], idx: number, rng: () => number): boolean {
  if (idx === 81) return true;
  const m = sudokuSprintCandidates(g, idx);
  const digits: number[] = [];
  for (let d = 1; d <= 9; d += 1) if (m & (1 << d)) digits.push(d);
  for (let k = digits.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rng() * (k + 1));
    const t = digits[k]!;
    digits[k] = digits[j]!;
    digits[j] = t;
  }
  for (const d of digits) {
    g[idx] = d;
    if (fillGrid(g, idx + 1, rng)) return true;
  }
  g[idx] = 0;
  return false;
}

/**
 * Seeded 9x9 Sudoku races. Every board has a unique solution (solver-checked clue removal).
 * Input: a = digit 1..9, x = cell 0..80. Correct digits score, wrong digits cost points and a
 * mistake; too many mistakes forfeits the board and a fresh one is dealt while time remains.
 */
export class SudokuSprintSim extends TickSimBase {
  grid: number[] = new Array(81).fill(0);
  given: boolean[] = new Array(81).fill(false);
  solution: number[] = new Array(81).fill(0);
  unitDone: boolean[] = new Array(27).fill(false);
  /** 1-based number of the board on screen. */
  board = 0;
  boardsSolved = 0;
  mistakes = 0;
  placed = 0;
  wrong = 0;
  clues = 0;
  /** >0 while between boards; `lastBoard` tells the client how the previous board ended. */
  breakMs = 0;
  lastBoard: 'solved' | 'failed' | null = null;
  lastBoardGain = 0;
  private boardGain = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: SudokuSprintConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:sudoku-sprint`);
    this.newBoard();
  }

  private newBoard(): void {
    const sol = new Array(81).fill(0);
    fillGrid(sol, 0, this.rng);
    const target = Math.max(this.cfg.minClues, this.cfg.startClues - this.boardsSolved * this.cfg.clueStep);
    const g = [...sol];
    const order = Array.from({ length: 81 }, (_, i) => i);
    for (let k = order.length - 1; k > 0; k -= 1) {
      const j = Math.floor(this.rng() * (k + 1));
      const t = order[k]!;
      order[k] = order[j]!;
      order[j] = t;
    }
    let clues = 81;
    const budget = { n: 25_000 };
    for (const i of order) {
      if (clues <= target || budget.n <= 0) break;
      const keep = g[i]!;
      g[i] = 0;
      const local = { n: Math.min(4000, budget.n) };
      const before = local.n;
      const n = countSolutions(g, 2, local);
      budget.n -= before - Math.max(0, local.n);
      if (n === 1) clues -= 1;
      else g[i] = keep;
    }
    this.solution = sol;
    this.grid = g;
    this.given = g.map((v) => v !== 0);
    this.unitDone = SUDOKU_SPRINT_UNITS.map((u) => u.every((i) => g[i] !== 0));
    this.clues = clues;
    this.mistakes = 0;
    this.boardGain = 0;
    this.board += 1;
    this.emit('board', this.board, clues);
  }

  private gain(p: number): void {
    this.score += p;
    this.boardGain += p;
  }

  input(a: number, x: number): void {
    if (this.over || this.breakMs > 0) return;
    if (a < 1 || a > 9 || x < 0 || x > 80) return;
    if (this.given[x] || this.grid[x] !== 0) return;
    if (this.solution[x] !== a) {
      this.mistakes += 1;
      this.wrong += 1;
      this.score = Math.max(0, this.score - this.cfg.wrongPenalty);
      this.boardGain -= this.cfg.wrongPenalty;
      this.emit('wrong', x, 0, a);
      if (this.mistakes >= this.cfg.maxMistakes) this.finishBoard('failed');
      return;
    }
    this.grid[x] = a;
    this.placed += 1;
    this.gain(this.cfg.correctPoints);
    this.emit('place', x, 0, a);
    const units = [ROW(x), 9 + COL(x), 18 + BOX(x)];
    let bonus = 0;
    for (const u of units) {
      if (this.unitDone[u]) continue;
      if (SUDOKU_SPRINT_UNITS[u]!.every((i) => this.grid[i] !== 0)) {
        this.unitDone[u] = true;
        bonus += this.cfg.unitBonus;
        this.emit('unit', u, x, this.cfg.unitBonus);
      }
    }
    this.gain(bonus);
    if (this.grid.every((v) => v !== 0)) {
      const flawless = this.mistakes === 0 ? Math.floor(this.cfg.solveBonus / 2) : 0;
      this.gain(this.cfg.solveBonus + flawless);
      this.boardsSolved += 1;
      this.emit('solved', this.board, 0, this.cfg.solveBonus + flawless, flawless ? 'flawless' : '');
      this.finishBoard('solved');
    }
  }

  private finishBoard(how: 'solved' | 'failed'): void {
    this.lastBoard = how;
    this.lastBoardGain = this.boardGain;
    if (how === 'failed') this.emit('failed', this.board);
    this.breakMs = SUDOKU_SPRINT_BREAK_MS;
  }

  protected override update(ms: number): void {
    if (this.breakMs > 0) {
      this.breakMs -= ms;
      if (this.breakMs <= 0) {
        this.breakMs = 0;
        this.newBoard();
      }
    }
  }

  summary(): Record<string, unknown> {
    return { boards: this.board, solved: this.boardsSolved, placed: this.placed, wrong: this.wrong };
  }
}

interface SudokuBotMemo {
  nextAt: number;
  board: number;
}
const sudokuBotMemo = new WeakMap<SudokuSprintSim, SudokuBotMemo>();

export const SUDOKU_SPRINT = defineTickGame<SudokuSprintConfig, SudokuSprintSim>({
  meta: {
    id: 'sudoku-sprint',
    name: 'Sudoku Sprint',
    category: 'puzzle',
    description:
      'Race the clock through freshly generated 9×9 number grids. Every board has exactly one solution — fill rows, columns and boxes for bonus points.',
    instructions:
      'Tap a cell, then tap a number (or type 1–9). Correct digits score points; wrong digits cost points and a mistake. Completing a row, column or 3×3 box earns a bonus and solving the board earns a big bonus. Three mistakes forfeit the board and a new one is dealt. Boards get harder as you solve them.',
    controls: 'Tap a cell and a number pad key, or arrows/WASD to move and 1–9 to enter.',
    displayOrder: 21,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 9, xMax: 80, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1005, 1460, 1496, 1590],
    params: {
      startClues: { kind: 'int', min: 30, max: 50, def: 42, label: 'Clues on the first board' },
      minClues: { kind: 'int', min: 24, max: 40, def: 30, label: 'Fewest clues on later boards' },
      clueStep: { kind: 'int', min: 0, max: 8, def: 3, label: 'Clues removed per solved board' },
      correctPoints: { kind: 'int', min: 1, max: 100, def: 10, label: 'Points per correct digit' },
      wrongPenalty: { kind: 'int', min: 0, max: 100, def: 15, label: 'Points lost per wrong digit' },
      unitBonus: { kind: 'int', min: 0, max: 200, def: 25, label: 'Bonus per completed row/column/box' },
      solveBonus: { kind: 'int', min: 0, max: 2000, def: 250, label: 'Bonus per solved board' },
      maxMistakes: { kind: 'int', min: 1, max: 9, def: 3, label: 'Mistakes allowed per board' },
    },
  },
  create: (seed, cfg) => new SudokuSprintSim(seed, cfg),
  bot: (sim, rng) => {
    let m = sudokuBotMemo.get(sim);
    if (!m) {
      m = { nextAt: 2500, board: sim.board };
      sudokuBotMemo.set(sim, m);
    }
    if (sim.breakMs > 0) return null;
    if (m.board !== sim.board) {
      m.board = sim.board;
      m.nextAt = sim.elapsedMs + 2500;
    }
    if (sim.elapsedMs < m.nextAt) return null;
    // Look for a naked single first (what a casual solver spots), else a hidden single.
    const singles: number[] = [];
    let open = -1;
    for (let i = 0; i < 81; i += 1) {
      if (sim.grid[i] !== 0) continue;
      open = i;
      const c = sudokuSprintCandidates(sim.grid, i);
      if (POP[c] === 1) singles.push(i);
    }
    if (open < 0) return null;
    let cell: number;
    let delay: number;
    if (singles.length > 0) {
      cell = singles[Math.floor(rng() * singles.length)]!;
      delay = 1800 + rng() * 2600;
    } else {
      // Hidden singles: the solver has to scan units — slower.
      const hidden: number[] = [];
      for (const u of SUDOKU_SPRINT_UNITS) {
        for (let d = 1; d <= 9; d += 1) {
          let spot = -1;
          let n = 0;
          for (const i of u) {
            if (sim.grid[i] === 0 && sudokuSprintCandidates(sim.grid, i) & (1 << d)) {
              spot = i;
              n += 1;
            }
          }
          if (n === 1) hidden.push(spot);
        }
      }
      cell = hidden.length ? hidden[Math.floor(rng() * hidden.length)]! : open;
      delay = hidden.length ? 3500 + rng() * 4500 : 6000 + rng() * 4000;
    }
    m.nextAt = sim.elapsedMs + Math.round(delay);
    let digit = sim.solution[cell]!;
    if (rng() < 0.06) {
      const c = sudokuSprintCandidates(sim.grid, cell) & ~(1 << digit);
      const opts: number[] = [];
      for (let d = 1; d <= 9; d += 1) if (c & (1 << d)) opts.push(d);
      digit = opts.length ? opts[Math.floor(rng() * opts.length)]! : (digit % 9) + 1;
    }
    return [digit, cell];
  },
});
