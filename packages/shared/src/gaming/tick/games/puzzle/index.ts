import type { TickGameDefinition } from '../../tick-core.js';
import { MERGE_TILES } from './merge-tiles.js';

/** Implemented puzzle tick games. Owned by the puzzle category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const PUZZLE_GAMES: TickGameDefinition<any, any>[] = [MERGE_TILES];

export * from './merge-tiles.js';
