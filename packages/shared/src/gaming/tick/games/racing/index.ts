import type { TickGameDefinition } from '../../tick-core.js';
import { HIGHWAY_RACER } from './highway-racer.js';

/** Implemented racing tick games. Owned by the racing category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const RACING_GAMES: TickGameDefinition<any, any>[] = [HIGHWAY_RACER];

export * from './highway-racer.js';
