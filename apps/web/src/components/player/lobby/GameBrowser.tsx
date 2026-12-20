import { useId, useMemo, type ReactNode } from 'react';
import { Info, SearchX } from 'lucide-react';
import type { GameCategoryDto, PlayerGameCardDto } from '@caseno/shared';
import { ErrorState } from '@/components/ui/states';
import { ApiClientError } from '@/services/api-client';
import { CategoryChips } from './CategoryChips';
import { GameFilterBar } from './GameFilterBar';
import { GameGrid, GameGridSkeleton } from './GameGrid';
import { buildCategoryOptions, filterAndSortGames } from './lobby-utils';
import type { LobbyFiltersController } from './useLobbyFilters';

interface GameBrowserProps {
  title?: string;
  titleIcon?: ReactNode;
  games: readonly PlayerGameCardDto[] | undefined;
  /** Server-side total; when larger than `games.length` the catalog was truncated. */
  totalItems?: number;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  categories: readonly GameCategoryDto[] | undefined;
  showCategories?: boolean;
  controller: LobbyFiltersController;
  onToggleFavorite: (game: PlayerGameCardDto) => void;
  isFavoritePending: (gameId: string) => boolean;
}

export function LobbyEmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--player-surface-card)] px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--player-surface-interactive)] text-[var(--text-muted)]">
        {icon ?? <SearchX className="h-6 w-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <p className="text-base font-semibold text-[var(--text-primary)]">{title}</p>
        <p className="mx-auto max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      </div>
      {action}
    </div>
  );
}

export const clearButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]';

/**
 * Full catalog browser: category chips, instant search, favourites/featured filters, sort and
 * the responsive grid. All filtering runs client-side over the single cached catalog query.
 */
export function GameBrowser({
  title,
  titleIcon,
  games,
  totalItems,
  isLoading,
  isError,
  error,
  onRetry,
  categories,
  showCategories = true,
  controller,
  onToggleFavorite,
  isFavoritePending,
}: GameBrowserProps) {
  const headingId = useId();
  const { filters, hasActiveFilters, clearAll } = controller;

  const categoryOptions = useMemo(
    () => buildCategoryOptions(categories, games),
    [categories, games],
  );
  const visibleGames = useMemo(
    () => (games ? filterAndSortGames(games, filters) : []),
    [games, filters],
  );

  const total = games?.length ?? 0;
  const truncated = typeof totalItems === 'number' && games ? totalItems > games.length : false;

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <h2
        id={headingId}
        className={
          title
            ? 'flex items-center gap-2 text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl'
            : 'sr-only'
        }
      >
        {titleIcon}
        {title ?? 'All games'}
      </h2>

      {showCategories && (categoryOptions.length > 0 || isLoading) && (
        isLoading && !games ? (
          <div aria-hidden="true" className="flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-11 w-28 shrink-0 animate-pulse rounded-full bg-[var(--bg-surface-muted)]" />
            ))}
          </div>
        ) : (
          <CategoryChips
            options={categoryOptions}
            active={filters.category}
            totalCount={total}
            onChange={controller.setCategory}
          />
        )
      )}

      <GameFilterBar
        searchValue={controller.searchInput}
        onSearchChange={controller.setSearch}
        favoritesOnly={filters.favoritesOnly}
        onFavoritesOnlyChange={controller.setFavoritesOnly}
        featuredOnly={filters.featuredOnly}
        onFeaturedOnlyChange={controller.setFeaturedOnly}
        newOnly={Boolean(filters.newOnly)}
        onNewOnlyChange={controller.setNewOnly}
        sort={filters.sort}
        onSortChange={controller.setSort}
      />

      {isLoading && !games ? (
        <GameGridSkeleton />
      ) : isError && !games ? (
        <ErrorState
          title="Games unavailable"
          message={
            error instanceof ApiClientError
              ? error.message
              : 'We could not load the game catalog. Check your connection and try again.'
          }
          onRetry={onRetry}
        />
      ) : (
        <>
          <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
            <p role="status" aria-live="polite" className="text-sm text-[var(--text-secondary)]">
              {hasActiveFilters ? (
                <>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">{visibleGames.length}</span>{' '}
                  of <span className="tabular-nums">{total}</span> games
                </>
              ) : (
                <>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">{total}</span>{' '}
                  {total === 1 ? 'game' : 'games'}
                </>
              )}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAll}
                className="min-h-11 rounded-[var(--radius-md)] px-2 text-sm font-medium text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--text-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]"
              >
                Clear filters
              </button>
            )}
          </div>

          {truncated && (
            <p className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Showing the first {games?.length ?? 0} of {totalItems} games in the catalog.
            </p>
          )}

          {total === 0 ? (
            <LobbyEmptyState
              title="No games available yet"
              description="Games appear here as soon as they are published to the catalog. Check back soon."
            />
          ) : visibleGames.length === 0 ? (
            <LobbyEmptyState
              title="No games match"
              description={
                filters.favoritesOnly && !filters.search && !filters.category
                  ? 'You have not saved any favourites yet. Tap the heart on a game to add it here.'
                  : 'Try a different search term or category, or clear the filters to see every game.'
              }
              action={
                <button type="button" onClick={clearAll} className={clearButtonClass}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <GameGrid
              games={visibleGames}
              label={title ?? 'Games'}
              onToggleFavorite={onToggleFavorite}
              isFavoritePending={isFavoritePending}
            />
          )}
        </>
      )}
    </section>
  );
}
