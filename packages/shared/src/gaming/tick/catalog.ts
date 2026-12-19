/** Aggregates every implemented tick game into engine specs. Owned by the lead integrator. */
import { ARCADE_GAMES } from './games/arcade/index.js';
import { PUZZLE_GAMES } from './games/puzzle/index.js';
import { RACING_GAMES } from './games/racing/index.js';
import { SHOOTING_GAMES } from './games/shooting/index.js';
import { SPORTS_GAMES } from './games/sports/index.js';
import { STRATEGY_GAMES } from './games/strategy/index.js';
import { STAR_GAMES } from './games/star/index.js';
import { buildTickEngine, type TickEngine, type TickGameDefinition } from './tick-core.js';
import type { TickGameId } from './ids.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TICK_GAME_DEFINITIONS: TickGameDefinition<any, any>[] = [
  ...SHOOTING_GAMES,
  ...ARCADE_GAMES,
  ...PUZZLE_GAMES,
  ...RACING_GAMES,
  ...STRATEGY_GAMES,
  ...SPORTS_GAMES,
  ...STAR_GAMES,
];

export const TICK_ENGINES: Record<string, TickEngine> = {};
for (const def of TICK_GAME_DEFINITIONS) {
  if (TICK_ENGINES[def.meta.id]) throw new Error(`Duplicate tick game id: ${def.meta.id}`);
  TICK_ENGINES[def.meta.id] = buildTickEngine(def);
}

export function getTickEngine(id: string | null | undefined): TickEngine | null {
  return id && Object.prototype.hasOwnProperty.call(TICK_ENGINES, id) ? TICK_ENGINES[id as TickGameId]! : null;
}
