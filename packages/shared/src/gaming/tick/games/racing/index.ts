import type { TickGameDefinition } from '../../tick-core.js';
import { BIKE_RUSH } from './bike-rush.js';
import { BOAT_RACING } from './boat-racing.js';
import { DRIFT_MASTER } from './drift-master.js';
import { HILL_RIDER } from './hill-rider.js';
import { HIGHWAY_RACER } from './highway-racer.js';
import { NINJA_RUN } from './ninja-run.js';
import { ROCKET_DASH } from './rocket-dash.js';
import { TANK_BATTLE } from './tank-battle.js';
import { TRAFFIC_ESCAPE } from './traffic-escape.js';
import { ZOMBIE_ESCAPE } from './zombie-escape.js';

/** Implemented racing tick games. Owned by the racing category agent. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const RACING_GAMES: TickGameDefinition<any, any>[] = [
  HIGHWAY_RACER, ROCKET_DASH, NINJA_RUN, BIKE_RUSH, DRIFT_MASTER, TRAFFIC_ESCAPE,
  BOAT_RACING, HILL_RIDER, ZOMBIE_ESCAPE, TANK_BATTLE,
];

export * from './highway-racer.js';
export * from './rocket-dash.js';
export * from './ninja-run.js';
export * from './bike-rush.js';
export * from './drift-master.js';
export * from './traffic-escape.js';
export * from './boat-racing.js';
export * from './hill-rider.js';
export * from './zombie-escape.js';
export * from './tank-battle.js';
