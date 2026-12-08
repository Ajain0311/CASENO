import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import type { ListPlayerGamesQuery } from '@caseno/validation';
import { GameCard } from '@/components/player/GameCard';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form-controls';
import { Pagination } from '@/components/ui/pagination';
import { Input, Skeleton } from '@/components/ui/primitives';
import { EmptyState, ErrorState } from '@/components/ui/states';
import {
  usePlayerGameCategoriesQuery,
  usePlayerGamesQuery,
  useTogglePlayerFavoriteMutation,
} from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';

export function PlayerGamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState<Partial<ListPlayerGamesQuery>>({
    page: 1,
    pageSize: 12,
    search: searchParams.get('search') ?? undefined,
    category: searchParams.get('category') ?? undefined,
    featuredOnly: searchParams.get('featuredOnly') === 'true' ? true : undefined,
    availability: 'all',
    sortBy: 'displayOrder',
  });
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');

  useEffect(() => {
    const urlCat = searchParams.get('category') ?? undefined;
    const urlSearch = searchParams.get('search') ?? undefined;
    const urlFeat = searchParams.get('featuredOnly') === 'true' ? true : undefined;
    setSearchInput(urlSearch ?? '');
    setFilters((prev) => ({
      ...prev,
      page: 1,
      category: urlCat,
      search: urlSearch,
      featuredOnly: urlFeat,
    }));
  }, [searchParams]);

  const categoriesQuery = usePlayerGameCategoriesQuery();
  const gamesQuery = usePlayerGamesQuery(filters);
  const favMutation = useTogglePlayerFavoriteMutation();

  const handleToggleFavorite = (game: PlayerGameCardDto) => {
    void favMutation.mutate({ gameId: game.id, nextFavorite: !game.isFavorite });
  };

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) {
      next.set('search', searchInput.trim());
    } else {
      next.delete('search');
    }
    setSearchParams(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          Free-Play Game Lobby
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Browse verified catalog titles by category, difficulty, and launch status.
        </p>
      </div>

      {/* Category Filter Pills */}
      {categoriesQuery.data && categoriesQuery.data.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('category');
              setSearchParams(next);
            }}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
              !filters.category
                ? 'border-[var(--player-accent-electric)] bg-[var(--player-surface-interactive)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            All Categories
          </button>
          {categoriesQuery.data.map((cat) => {
            const active = filters.category?.toLowerCase() === cat.slug.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set('category', cat.slug);
                  setSearchParams(next);
                }}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-[var(--player-accent-electric)] bg-[var(--player-surface-interactive)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat.name}
                {typeof cat.gameCount === 'number' ? ` (${cat.gameCount})` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Search & Controls */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <form onSubmit={applySearch} className="flex gap-2 lg:col-span-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search game name..."
              className="pl-8"
            />
          </div>
          <Button type="submit" size="sm" variant="outline">
            Search
          </Button>
        </form>

        <Select
          aria-label="Filter by difficulty"
          value={filters.difficulty ?? ''}
          onChange={(e) =>
            setFilters((p) => ({
              ...p,
              page: 1,
              difficulty: (e.target.value || undefined) as ListPlayerGamesQuery['difficulty'],
            }))
          }
        >
          <option value="">All Difficulties</option>
          <option value="casual">Casual</option>
          <option value="standard">Standard</option>
          <option value="challenge">Challenge</option>
        </Select>

        <Select
          aria-label="Filter by availability"
          value={filters.availability ?? 'all'}
          onChange={(e) =>
            setFilters((p) => ({
              ...p,
              page: 1,
              availability: (e.target.value || 'all') as ListPlayerGamesQuery['availability'],
            }))
          }
        >
          <option value="all">All Availability</option>
          <option value="coming_soon">Coming Soon</option>
          <option value="maintenance">Maintenance</option>
          <option value="playable">Playable</option>
        </Select>

        <Select
          aria-label="Sort games"
          value={filters.sortBy ?? 'displayOrder'}
          onChange={(e) =>
            setFilters((p) => ({
              ...p,
              page: 1,
              sortBy: (e.target.value || 'displayOrder') as ListPlayerGamesQuery['sortBy'],
            }))
          }
        >
          <option value="displayOrder">Curated Order</option>
          <option value="name">Name (A–Z)</option>
          <option value="newest">Newest Added</option>
        </Select>
      </div>

      {gamesQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : gamesQuery.isError || !gamesQuery.data ? (
        <ErrorState
          title="Game Lobby Unavailable"
          message={
            gamesQuery.error instanceof ApiClientError
              ? gamesQuery.error.message
              : 'Unable to load the game catalog.'
          }
          onRetry={() => void gamesQuery.refetch()}
        />
      ) : gamesQuery.data.items.length === 0 ? (
        <EmptyState
          title="No matching games found"
          description="Try clearing search filters or check back when your Super Admin enables new catalog entries."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gamesQuery.data.items.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                onToggleFavorite={handleToggleFavorite}
                favoritePending={favMutation.isPending}
              />
            ))}
          </div>

          {gamesQuery.data.pagination && (
            <Pagination
              pagination={gamesQuery.data.pagination}
              onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
            />
          )}
        </div>
      )}
    </div>
  );
}
