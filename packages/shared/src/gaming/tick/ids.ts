/**
 * Engine keys of every game built on the shared deterministic "tick" framework, aggregated from
 * the per-category id lists. Import-free apart from those lists so `types.ts` can derive
 * `GameEngineId` without a cycle.
 */
import { ARCADE_GAME_IDS } from './games/arcade/ids.js';
import { PUZZLE_GAME_IDS } from './games/puzzle/ids.js';
import { RACING_GAME_IDS } from './games/racing/ids.js';
import { SHOOTING_GAME_IDS } from './games/shooting/ids.js';
import { SPORTS_GAME_IDS } from './games/sports/ids.js';
import { STRATEGY_GAME_IDS } from './games/strategy/ids.js';

import { STAR_GAME_IDS } from './games/star/ids.js';

export const TICK_GAME_IDS = [
  ...SHOOTING_GAME_IDS,
  ...ARCADE_GAME_IDS,
  ...PUZZLE_GAME_IDS,
  ...RACING_GAME_IDS,
  ...STRATEGY_GAME_IDS,
  ...SPORTS_GAME_IDS,
  ...STAR_GAME_IDS,
] as const;

export type TickGameId = (typeof TICK_GAME_IDS)[number];

export function isTickGameId(key: string | null | undefined): key is TickGameId {
  return typeof key === 'string' && (TICK_GAME_IDS as readonly string[]).includes(key);
}
