import type { TickGameDefinition } from '../../tick-core.js';
import { BALL_BOUNCE } from './ball-bounce.js';
import { COIN_COLLECTOR } from './coin-collector.js';
import { ENDLESS_ROAD } from './endless-road.js';
import { JUMP_MASTER } from './jump-master.js';
import { NEON_RUNNER } from './neon-runner.js';
import { SKY_HOPPER } from './sky-hopper.js';
import { SNAKE_RUSH } from './snake-rush.js';
import { STACK_TOWER } from './stack-tower.js';

/** Implemented arcade tick games. Owned by the arcade category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ARCADE_GAMES: TickGameDefinition<any, any>[] = [SNAKE_RUSH, SKY_HOPPER, STACK_TOWER, BALL_BOUNCE, NEON_RUNNER, COIN_COLLECTOR, JUMP_MASTER, ENDLESS_ROAD];

export * from './snake-rush.js';
export * from './sky-hopper.js';
export * from './stack-tower.js';
export * from './ball-bounce.js';
export * from './neon-runner.js';
export * from './coin-collector.js';
export * from './jump-master.js';
export * from './endless-road.js';
export * from './arcade-input-meter.js';
