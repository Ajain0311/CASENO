import type { TickGameDefinition } from '../../tick-core.js';
import { GALAXY_DEFENDER } from './galaxy-defender.js';

/** Implemented shooting tick games. Owned by the shooting category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SHOOTING_GAMES: TickGameDefinition<any, any>[] = [GALAXY_DEFENDER];

export * from './galaxy-defender.js';
