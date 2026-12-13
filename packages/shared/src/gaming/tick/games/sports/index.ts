import type { TickGameDefinition } from '../../tick-core.js';
import { DARTS_PRO } from './darts-pro.js';
import { HOOP_SHOT } from './hoop-shot.js';

/** Implemented sports tick games. Owned by the sports category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SPORTS_GAMES: TickGameDefinition<any, any>[] = [HOOP_SHOT, DARTS_PRO];

export * from './hoop-shot.js';
export * from './darts-pro.js';
