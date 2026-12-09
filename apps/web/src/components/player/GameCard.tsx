import { Gamepad2, Heart, Star, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface GameCardProps {
  game: PlayerGameCardDto;
  onToggleFavorite?: (game: PlayerGameCardDto) => void;
  favoritePending?: boolean;
}

export function GameCard({ game, onToggleFavorite, favoritePending }: GameCardProps) {
  const isMaintenance = game.availabilityState === 'MAINTENANCE';
  const isComingSoon = game.availabilityState === 'COMING_SOON';

  return (
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)] transition-all duration-150 hover:border-[var(--player-accent-electric)]">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--player-surface-interactive)]">
        {game.thumbnailRef || game.slug === 'ocean-hunter' ? (
          <img
            src={game.thumbnailRef ?? '/artwork/ocean-hunter-banner.svg'}
            alt={`${game.name} artwork`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--player-accent-electric)]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {game.categoryName ?? game.category}
            </span>
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {game.isFeatured && (
            <Badge variant="success" className="gap-1">
              <Star className="h-3 w-3" />
              Featured
            </Badge>
          )}
          {isMaintenance ? (
            <Badge variant="warning" className="gap-1">
              <Wrench className="h-3 w-3" />
              Maintenance
            </Badge>
          ) : isComingSoon ? (
            <Badge variant="neutral">Coming Soon</Badge>
          ) : (
            <Badge variant="success">Playable</Badge>
          )}
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            disabled={favoritePending}
            aria-label={
              game.isFavorite
                ? `Remove ${game.name} from favorites`
                : `Add ${game.name} to favorites`
            }
            aria-pressed={game.isFavorite}
            onClick={() => onToggleFavorite(game)}
            className={cn(
              'absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric)]',
              game.isFavorite
                ? 'text-[var(--status-danger)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            <Heart
              className={cn('h-4 w-4', game.isFavorite && 'fill-current')}
            />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--player-accent-electric)]">
              {game.categoryName ?? game.category}
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              v{game.configVersion}
            </span>
          </div>
          <h3 className="line-clamp-1 text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {game.name}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {game.description ??
              'Configured free-play experience with transparent difficulty levels.'}
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap gap-1">
            {game.supportedDifficulties.map((diff) => (
              <span
                key={diff}
                className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[10px] font-medium capitalize text-[var(--text-secondary)]"
              >
                {diff}
              </span>
            ))}
          </div>

          <Button
            asChild
            size="sm"
            variant={isMaintenance || isComingSoon ? 'outline' : 'primary'}
            className="w-full"
          >
            <Link to={`/player/games/${game.slug}`}>
              {isMaintenance
                ? 'View Maintenance Notice'
                : isComingSoon
                  ? 'View Details & Rules'
                  : 'Play Free Game'}
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
