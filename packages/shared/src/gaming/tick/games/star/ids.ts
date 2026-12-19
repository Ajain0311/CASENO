/** CASENO originals in the permanent starred collection (independent of featured status). */
import { STAR_EXPANSION } from './roster.js';

export const STAR_GAME_IDS = ['leopard-relic-hunt', 'moonwolf-trail', 'piggy-vault-puzzle', ...STAR_EXPANSION.map((entry) => entry.id)] as const;
export type StarGameId = (typeof STAR_GAME_IDS)[number];

export function isStarGameId(value: string | null | undefined): value is StarGameId {
  return typeof value === 'string' && (STAR_GAME_IDS as readonly string[]).includes(value);
}
