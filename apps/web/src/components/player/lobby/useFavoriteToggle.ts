import { useCallback, useState } from 'react';
import type { PlayerGameCardDto } from '@caseno/shared';
import { useTogglePlayerFavoriteMutation } from '@/hooks/usePlayer';

interface FavoriteToggleOptions {
  /** Called synchronously before the request (e.g. to hide a card optimistically). */
  onToggleStart?: (game: PlayerGameCardDto, nextFavorite: boolean) => void;
  /** Called when the server rejects the change (the shared hook already rolls caches back). */
  onToggleError?: (game: PlayerGameCardDto, nextFavorite: boolean) => void;
}

/**
 * Wraps the existing optimistic favourite mutation and tracks pending state per game, so one
 * in-flight request disables only its own heart rather than every card on the page.
 * Uses `mutateAsync` because per-call `mutate` callbacks only fire for the latest call.
 */
export function useFavoriteToggle({ onToggleStart, onToggleError }: FavoriteToggleOptions = {}) {
  const { mutateAsync } = useTogglePlayerFavoriteMutation();
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set());

  const toggle = useCallback(
    (game: PlayerGameCardDto) => {
      const nextFavorite = !game.isFavorite;
      setPendingIds((prev) => new Set(prev).add(game.id));
      onToggleStart?.(game, nextFavorite);
      mutateAsync({ gameId: game.id, nextFavorite })
        .catch(() => onToggleError?.(game, nextFavorite))
        .finally(() =>
          setPendingIds((prev) => {
            const next = new Set(prev);
            next.delete(game.id);
            return next;
          }),
        );
    },
    [mutateAsync, onToggleStart, onToggleError],
  );

  const isPending = useCallback((gameId: string) => pendingIds.has(gameId), [pendingIds]);

  return { toggle, isPending };
}
