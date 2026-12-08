import { useState } from 'react';
import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import { GameCard } from '@/components/player/GameCard';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import {
  usePlayerFavoritesQuery,
  useTogglePlayerFavoriteMutation,
} from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';

export function PlayerFavoritesPage() {
  const [page, setPage] = useState(1);
  const favoritesQuery = usePlayerFavoritesQuery({ page, pageSize: 12 });
  const favMutation = useTogglePlayerFavoriteMutation();

  const handleToggleFavorite = (game: PlayerGameCardDto) => {
    void favMutation.mutate({ gameId: game.id, nextFavorite: !game.isFavorite });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Favorite Games
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Your saved free-play games persisted cleanly to your Player account.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/player/games">
            <Compass className="h-3.5 w-3.5" />
            Browse Catalog
          </Link>
        </Button>
      </div>

      {favoritesQuery.isLoading ? (
        <LoadingState message="Loading your saved favorites..." />
      ) : favoritesQuery.isError || !favoritesQuery.data ? (
        <ErrorState
          title="Favorites Unavailable"
          message={
            favoritesQuery.error instanceof ApiClientError
              ? favoritesQuery.error.message
              : 'Unable to load favorite games.'
          }
          onRetry={() => void favoritesQuery.refetch()}
        />
      ) : favoritesQuery.data.items.length === 0 ? (
        <EmptyState
          title="No favorite games saved yet"
          description="Tap the heart icon on any enabled game in the Game Lobby to save it here."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favoritesQuery.data.items.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                onToggleFavorite={handleToggleFavorite}
                favoritePending={favMutation.isPending}
              />
            ))}
          </div>

          {favoritesQuery.data.pagination && (
            <Pagination
              pagination={favoritesQuery.data.pagination}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </div>
  );
}
