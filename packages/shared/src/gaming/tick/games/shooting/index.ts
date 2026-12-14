import type { TickGameDefinition } from '../../tick-core.js';
import { ALIEN_ATTACK } from './alien-attack.js';
import { ASTEROID_BLAST } from './asteroid-blast.js';
import { BUBBLE_BURST } from './bubble-burst.js';
import { DEEP_SEA_DIVE } from './deep-sea-dive.js';
import { GALAXY_DEFENDER } from './galaxy-defender.js';
import { SHARK_HUNTER } from './shark-hunter.js';
import { SUBMARINE_BATTLE } from './submarine-battle.js';
import { TARGET_MASTER } from './target-master.js';

/** Implemented shooting tick games. Owned by the shooting category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SHOOTING_GAMES: TickGameDefinition<any, any>[] = [GALAXY_DEFENDER, ALIEN_ATTACK, BUBBLE_BURST, ASTEROID_BLAST, SHARK_HUNTER, TARGET_MASTER, SUBMARINE_BATTLE, DEEP_SEA_DIVE];

export * from './galaxy-defender.js';
export * from './alien-attack.js';
export * from './bubble-burst.js';
export * from './asteroid-blast.js';
export * from './shark-hunter.js';
export * from './target-master.js';
export * from './submarine-battle.js';
export * from './deep-sea-dive.js';
