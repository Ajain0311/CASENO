import { useDeferredValue, useMemo, useState } from 'react';
import { Compass, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/ui/states';
import { LobbyEmptyState, clearButtonClass } from '@/components/player/lobby/GameBrowser';
import { GameGrid, GameGridSkeleton } from '@/components/player/lobby/GameGrid';
import { LobbySearchInput } from '@/components/player/lobby/LobbySearchInput';
import { LOBBY_CATALOG_QUERY, filterAndSortGames } from '@/components/player/lobby/lobby-utils';
import { useFavoriteToggle } from '@/components/player/lobby/useFavoriteToggle';
import { usePlayerGamesQuery } from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';

/**
 * Favourites are derived from the shared catalog query: the favourite mutation patches that cache
 * optimistically, so removing a heart updates this page instantly (and rolls back on failure)
 * without an extra request.
 */
export function PlayerFavoritesPage() {
  const catalogQuery = usePlayerGamesQuery(LOBBY_CATALOG_QUERY);
  const favorites = useFavoriteToggle();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const catalog = catalogQuery.data?.items;

  const allFavorites = useMemo(
    () =>
      catalog
        ? filterAndSortGames(catalog, {
            search: '',
            category: null,
            favoritesOnly: true,
            featuredOnly: false,
            sort: 'name',
          })
        : [],
    [catalog],
  );

  const visible = useMemo(
    () =>
      filterAndSortGames(allFavorites, {
        search: deferredSearch,
        category: null,
        favoritesOnly: false,
        featuredOnly: false,
        sort: 'name',
      }),
    [allFavorites, deferredSearch],
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            <Heart className="h-6 w-6 fill-current text-[var(--status-danger)]" aria-hidden="true" />
            Favourites
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {catalog
              ? `${allFavorites.length} saved ${allFavorites.length === 1 ? 'game' : 'games'}, kept on your account across devices.`
              : 'Your saved games, kept on your account across devices.'}
          </p>
        </div>
        <Link
          to="/player/games"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]"
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          Browse all games
        </Link>
      </header>

      {catalogQuery.isLoading && !catalog ? (
        <GameGridSkeleton count={5} />
      ) : catalogQuery.isError && !catalog ? (
        <ErrorState
          title="Favourites unavailable"
          message={
            catalogQuery.error instanceof ApiClientError
              ? catalogQuery.error.message
              : 'We could not load your favourite games. Check your connection and try again.'
          }
          onRetry={() => void catalogQuery.refetch()}
        />
      ) : allFavorites.length === 0 ? (
        <LobbyEmptyState
          icon={<Heart className="h-6 w-6" aria-hidden="true" />}
          title="No favourites yet"
          description="Tap the heart on any game to save it here for quick access."
          action={
            <Link to="/player/games" className={clearButtonClass}>
              Find games to love
            </Link>
          }
        />
      ) : (
        <section aria-labelledby="favourites-list-heading" className="space-y-4">
          <h2 id="favourites-list-heading" className="sr-only">
            Saved games
          </h2>
          {allFavorites.length > 4 && (
            <LobbySearchInput
              value={search}
              onChange={setSearch}
              label="Search favourites"
              placeholder="Search your favourites"
              className="sm:max-w-md"
            />
          )}
          <p role="status" aria-live="polite" className="sr-only">
            {visible.length} of {allFavorites.length} favourites shown
          </p>
          {visible.length === 0 ? (
            <LobbyEmptyState
              title="No favourites match"
              description="Try a different search term."
              action={
                <button type="button" onClick={() => setSearch('')} className={clearButtonClass}>
                  Clear search
                </button>
              }
            />
          ) : (
            <GameGrid
              games={visible}
              label="Favourite games"
              onToggleFavorite={favorites.toggle}
              isFavoritePending={favorites.isPending}
            />
          )}
        </section>
      )}
    </div>
  );
}
