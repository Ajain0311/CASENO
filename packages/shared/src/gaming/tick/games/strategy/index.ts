import type { TickGameDefinition } from '../../tick-core.js';
import { FOUR_IN_A_ROW } from './four-in-a-row.js';

/** Implemented strategy tick games. Owned by the strategy category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const STRATEGY_GAMES: TickGameDefinition<any, any>[] = [FOUR_IN_A_ROW];

export * from './four-in-a-row.js';
