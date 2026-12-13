import type { PlayerGameCardDto } from '@caseno/shared';
import { getGameArt } from '@/games/registry/game-client-registry';

/**
 * Artwork resolution order: catalog thumbnail, registry art by engine key, registry art by slug.
 * Returns `undefined` when no art exists so callers render the branded placeholder instead.
 */
export function resolveGameArt(
  game: Pick<PlayerGameCardDto, 'thumbnailRef' | 'engineKey' | 'slug'>,
): string | undefined {
  return game.thumbnailRef ?? getGameArt(game.engineKey) ?? getGameArt(game.slug);
}
