import type { TickGameDefinition } from '../../tick-core.js';
import { BIKE_RUSH } from './bike-rush.js';
import { DRIFT_MASTER } from './drift-master.js';
import { HIGHWAY_RACER } from './highway-racer.js';
import { NINJA_RUN } from './ninja-run.js';
import { ROCKET_DASH } from './rocket-dash.js';
import { TRAFFIC_ESCAPE } from './traffic-escape.js';

/** Implemented racing tick games. Owned by the racing category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const RACING_GAMES: TickGameDefinition<any, any>[] = [HIGHWAY_RACER, ROCKET_DASH, NINJA_RUN, BIKE_RUSH, DRIFT_MASTER, TRAFFIC_ESCAPE];

export * from './highway-racer.js';
export * from './rocket-dash.js';
export * from './ninja-run.js';
export * from './bike-rush.js';
export * from './drift-master.js';
export * from './traffic-escape.js';
