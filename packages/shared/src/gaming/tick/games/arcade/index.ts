import type { TickGameDefinition } from '../../tick-core.js';
import { SNAKE_RUSH } from './snake-rush.js';

/** Implemented arcade tick games. Owned by the arcade category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ARCADE_GAMES: TickGameDefinition<any, any>[] = [SNAKE_RUSH];

export * from './snake-rush.js';
