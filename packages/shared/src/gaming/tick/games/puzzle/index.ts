import type { TickGameDefinition } from '../../tick-core.js';
import { MERGE_TILES } from './merge-tiles.js';
import { SUDOKU_SPRINT } from './sudoku-sprint.js';
import { PAIR_FLIP } from './pair-flip.js';
import { BLOCK_FIT } from './block-fit.js';
import { GEM_SWAP } from './gem-swap.js';
import { LIQUID_SORT } from './liquid-sort.js';
import { MAZE_ESCAPE } from './maze-escape.js';
import { WORD_HUNT } from './word-hunt.js';

/** Implemented puzzle tick games. Owned by the puzzle category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const PUZZLE_GAMES: TickGameDefinition<any, any>[] = [MERGE_TILES, SUDOKU_SPRINT, PAIR_FLIP, BLOCK_FIT, GEM_SWAP, LIQUID_SORT, MAZE_ESCAPE, WORD_HUNT];

export * from './merge-tiles.js';
export * from './sudoku-sprint.js';
export * from './pair-flip.js';
export * from './block-fit.js';
export * from './gem-swap.js';
export * from './liquid-sort.js';
export * from './maze-escape.js';
export * from './word-hunt.js';
