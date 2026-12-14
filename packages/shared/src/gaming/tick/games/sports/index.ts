import type { TickGameDefinition } from '../../tick-core.js';
import { AIR_HOCKEY } from './air-hockey.js';
import { ARCHERY_PRO } from './archery-pro.js';
import { BOWLING_STRIKE } from './bowling-strike.js';
import { CRICKET_HIT } from './cricket-hit.js';
import { DARTS_PRO } from './darts-pro.js';
import { HOOP_SHOT } from './hoop-shot.js';
import { MINI_GOLF } from './mini-golf.js';
import { PENALTY_KICK } from './penalty-kick.js';
import { POOL_SHOT } from './pool-shot.js';
import { TABLE_TENNIS } from './table-tennis.js';

/** Implemented sports tick games. Owned by the sports category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SPORTS_GAMES: TickGameDefinition<any, any>[] = [HOOP_SHOT, DARTS_PRO, ARCHERY_PRO, PENALTY_KICK, BOWLING_STRIKE, MINI_GOLF, CRICKET_HIT, AIR_HOCKEY, TABLE_TENNIS, POOL_SHOT];

export * from './hoop-shot.js';
export * from './darts-pro.js';
export * from './archery-pro.js';
export * from './penalty-kick.js';
export * from './bowling-strike.js';
export * from './mini-golf.js';
export * from './cricket-hit.js';
export * from './air-hockey.js';
export * from './table-tennis.js';
export * from './pool-shot.js';
