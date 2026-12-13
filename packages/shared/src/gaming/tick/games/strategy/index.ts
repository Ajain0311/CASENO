import type { TickGameDefinition } from '../../tick-core.js';
import { FOUR_IN_A_ROW } from './four-in-a-row.js';
import { MINE_SWEEP } from './mine-sweep.js';
import { TIC_TAC_TOE_PLUS } from './tic-tac-toe-plus.js';
import { CHECKERS_DUEL } from './checkers-duel.js';
import { KLONDIKE_SOLITAIRE } from './klondike-solitaire.js';
import { SEA_BATTLE } from './sea-battle.js';
import { MAHJONG_TILES } from './mahjong-tiles.js';
import { LUDO_RACE } from './ludo-race.js';
import { CHESS_DUEL } from './chess-duel.js';

/** Implemented strategy tick games. Owned by the strategy category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const STRATEGY_GAMES: TickGameDefinition<any, any>[] = [FOUR_IN_A_ROW, MINE_SWEEP, TIC_TAC_TOE_PLUS, CHECKERS_DUEL, KLONDIKE_SOLITAIRE, SEA_BATTLE, MAHJONG_TILES, LUDO_RACE, CHESS_DUEL];

export * from './four-in-a-row.js';
export * from './mine-sweep.js';
export * from './tic-tac-toe-plus.js';
export * from './checkers-duel.js';
export * from './klondike-solitaire.js';
export * from './sea-battle.js';
export * from './mahjong-tiles.js';
export * from './ludo-race.js';
export * from './chess-duel.js';
