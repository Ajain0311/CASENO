import type { TickGameDefinition } from '../../tick-core.js';
import { ALIEN_ATTACK } from './alien-attack.js';
import { ASTEROID_BLAST } from './asteroid-blast.js';
import { BUBBLE_BURST } from './bubble-burst.js';
import { GALAXY_DEFENDER } from './galaxy-defender.js';

/** Implemented shooting tick games. Owned by the shooting category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SHOOTING_GAMES: TickGameDefinition<any, any>[] = [GALAXY_DEFENDER, ALIEN_ATTACK, BUBBLE_BURST, ASTEROID_BLAST];

export * from './galaxy-defender.js';
export * from './alien-attack.js';
export * from './bubble-burst.js';
export * from './asteroid-blast.js';
