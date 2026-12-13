import type { TickGameDefinition } from '../../tick-core.js';
import { SKY_HOPPER } from './sky-hopper.js';
import { SNAKE_RUSH } from './snake-rush.js';
import { STACK_TOWER } from './stack-tower.js';

/** Implemented arcade tick games. Owned by the arcade category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ARCADE_GAMES: TickGameDefinition<any, any>[] = [SNAKE_RUSH, SKY_HOPPER, STACK_TOWER];

export * from './snake-rush.js';
export * from './sky-hopper.js';
export * from './stack-tower.js';
export * from './arcade-input-meter.js';
