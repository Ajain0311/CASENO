import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface SlideTilesConfig extends TickConfigBase {
  shuffleMoves: number;
  boardPoints: number;
}

export const SLIDE_TILES_BREAK_MS = 900;
export const SLIDE_TILES_INPUT_CAP = 8;

function adjacent(cell: number, size: number): number[] {
  const col = cell % size;
  const row = Math.floor(cell / size);
  const cells: number[] = [];
  if (col > 0) cells.push(cell - 1);
  if (col < size - 1) cells.push(cell + 1);
  if (row > 0) cells.push(cell - size);
  if (row < size - 1) cells.push(cell + size);
  return cells;
}

export class SlideTilesSim extends TickSimBase {
  board: number[] = [];
  size = 3;
  empty = 0;
  level = 0;
  totalMoves = 0;
  cleared = 0;
  breakMs = 0;
  private moves = 0;
  private startMs = 0;
  private readonly rng: () => number;
  private solution: number[] = [];

  constructor(seed: string, private readonly cfg: SlideTilesConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:slide-tiles`);
    this.build();
  }

  canSlide(cell: number): boolean {
    return !this.over && this.breakMs === 0 && adjacent(this.empty, this.size).includes(cell);
  }

  /** The reference bot reverses the scramble. This never participates in scoring. */
  referenceMoves(): readonly number[] {
    return this.solution;
  }

  private build(): void {
    this.level += 1;
    this.size = this.level <= 2 ? 3 : 4;
    const count = this.size * this.size;
    const board = Array.from({ length: count }, (_, cell) => (cell + 1) % count);
    let empty = count - 1;
    const history: number[] = [];
    const visited = new Set([board.join(',')]);
    const steps = Math.min(42, this.cfg.shuffleMoves + (this.level - 1) * 4);
    for (let i = 0; i < steps; i += 1) {
      const candidates = adjacent(empty, this.size).filter((cell) => {
        const next = [...board];
        next[empty] = next[cell]!;
        next[cell] = 0;
        return !visited.has(next.join(','));
      });
      if (candidates.length === 0) break;
      const next = candidates[Math.floor(this.rng() * candidates.length)]!;
      board[empty] = board[next]!;
      board[next] = 0;
      history.push(empty);
      empty = next;
      visited.add(board.join(','));
    }
    this.board = board;
    this.empty = empty;
    this.solution = history.reverse();
    this.startMs = this.elapsedMs;
    this.moves = 0;
    this.emit('board');
  }

  input(a: number, x: number): void {
    if (a !== 0 || !this.canSlide(x)) return;
    const destination = this.empty;
    this.board[destination] = this.board[x]!;
    this.board[x] = 0;
    this.empty = x;
    this.moves += 1;
    this.totalMoves += 1;
    this.emit('slide', x, destination, this.board[destination]);

    if (!this.board.every((tile, index) => tile === (index + 1) % this.board.length)) return;
    this.cleared += 1;
    const seconds = Math.floor((this.elapsedMs - this.startMs) / 1000);
    const bonus = Math.max(0, 160 - 2 * seconds - 2 * this.moves);
    const gained = this.cfg.boardPoints * (this.size - 2) + bonus;
    this.score += gained;
    this.breakMs = SLIDE_TILES_BREAK_MS;
    this.emit('clear', undefined, undefined, gained);
  }

  protected override update(ms: number): void {
    if (this.breakMs === 0) return;
    this.breakMs = Math.max(0, this.breakMs - ms);
    if (this.breakMs === 0) this.build();
  }

  summary(): Record<string, unknown> {
    return { boardsCleared: this.cleared, moves: this.totalMoves };
  }
}

const botMemo = new WeakMap<SlideTilesSim, { level: number; step: number; nextMs: number; pace: number }>();

export const SLIDE_TILES = defineTickGame<SlideTilesConfig, SlideTilesSim>({
  meta: {
    id: 'slide-tiles',
    name: 'Slide Tiles',
    category: 'puzzle',
    description: 'Restore scrambled brass tiles to numerical order. The first two boards are 3×3 before the grid expands to 4×4.',
    instructions: 'Slide one tile at a time into the gap. Arrange numbers left to right and top to bottom, with the gap at the lower right. A solved 3×3 board earns the base points and a 4×4 board earns twice that amount. Each solve adds up to 160 bonus points, reduced by 2 per move and per elapsed second.',
    controls: 'Tap an adjacent tile or use the arrow keys to move the gap.',
    displayOrder: 28,
    engineVersion: '1.0.0',
    width: 420,
    height: 540,
    inputBounds: { aMax: 0, xMax: 15, yMax: 0 },
    maxInputsPerSecond: SLIDE_TILES_INPUT_CAP,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1864, 1900, 2376, 2380],
    params: {
      shuffleMoves: { kind: 'int', min: 8, max: 24, def: 15, label: 'Initial shuffle moves' },
      boardPoints: { kind: 'int', min: 60, max: 500, def: 200, label: 'Base points per 3×3 solve' },
    },
  },
  create: (seed, cfg) => new SlideTilesSim(seed, cfg),
  bot: (sim, rng) => {
    let state = botMemo.get(sim);
    if (!state) {
      state = { level: 0, step: 0, nextMs: 0, pace: 0.75 + rng() * 1.3 };
      botMemo.set(sim, state);
    }
    if (state.level !== sim.level) {
      state.level = sim.level;
      state.step = 0;
      state.nextMs = sim.elapsedMs + 600 + rng() * 1100;
    }
    if (sim.breakMs > 0 || sim.elapsedMs < state.nextMs) return null;
    const tile = sim.referenceMoves()[state.step];
    if (tile === undefined) return null;
    state.step += 1;
    state.nextMs = sim.elapsedMs + (360 + rng() * 820) * state.pace;
    return [0, tile];
  },
});
