import { GameBrowser } from '@/components/player/lobby/GameBrowser';
import { LOBBY_CATALOG_QUERY } from '@/components/player/lobby/lobby-utils';
import { useFavoriteToggle } from '@/components/player/lobby/useFavoriteToggle';
import { useLobbyFilters } from '@/components/player/lobby/useLobbyFilters';
import { usePlayerGameCategoriesQuery, usePlayerGamesQuery } from '@/hooks/usePlayer';

export function PlayerGamesPage() {
  const categoriesQuery = usePlayerGameCategoriesQuery();
  const catalogQuery = usePlayerGamesQuery(LOBBY_CATALOG_QUERY);
  const filtersController = useLobbyFilters();
  const favorites = useFavoriteToggle();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Game library
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Every game in the catalog. Search, filter by category and save your favourites. Games use
          virtual coins only, which have no monetary value.
        </p>
      </header>

      <GameBrowser
        games={catalogQuery.data?.items}
        totalItems={catalogQuery.data?.pagination?.totalItems}
        isLoading={catalogQuery.isLoading}
        isError={catalogQuery.isError}
        error={catalogQuery.error}
        onRetry={() => void catalogQuery.refetch()}
        categories={categoriesQuery.data}
        controller={filtersController}
        onToggleFavorite={favorites.toggle}
        isFavoritePending={favorites.isPending}
      />
    </div>
  );
}
