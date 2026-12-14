import type { PlayerGameCardDto } from '@caseno/shared';
import { GameCard, GameCardSkeleton } from '@/components/player/GameCard';

export const GAME_GRID_CLASS =
  'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

interface GameGridProps {
  games: readonly PlayerGameCardDto[];
  onToggleFavorite?: (game: PlayerGameCardDto) => void;
  isFavoritePending?: (gameId: string) => boolean;
  label?: string;
}

/** Responsive card grid: 2 columns on phones, 3/4/5 on wider screens. */
export function GameGrid({ games, onToggleFavorite, isFavoritePending, label }: GameGridProps) {
  return (
    <ul role="list" aria-label={label} className={GAME_GRID_CLASS}>
      {games.map((game) => (
        <li key={game.id}>
          <GameCard
            game={game}
            onToggleFavorite={onToggleFavorite}
            favoritePending={isFavoritePending?.(game.id) ?? false}
          />
        </li>
      ))}
    </ul>
  );
}

export function GameGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading games">
      <div className={GAME_GRID_CLASS}>
        {Array.from({ length: count }, (_, i) => (
          <GameCardSkeleton key={i} />
        ))}
      </div>
      <span className="sr-only">Loading games…</span>
    </div>
  );
}
