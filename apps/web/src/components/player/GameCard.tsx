import { memo } from 'react';
import { Heart, Play, Sparkles, Star, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { isNewGame, isStarGameId } from '@caseno/shared/gaming';
import type { PlayerGameCardDto } from '@caseno/shared';
import { cn } from '@/lib/utils';
import { GameArt } from './lobby/GameArt';
import { useGameLaunch } from './launch/GameLaunchContext';

interface GameCardProps {
  game: PlayerGameCardDto;
  onToggleFavorite?: (game: PlayerGameCardDto) => void;
  /** Pending state for THIS card's favourite request only. */
  favoritePending?: boolean;
  /** `rail` is the compact variant used in horizontal rows. */
  variant?: 'grid' | 'rail';
  /** Optional secondary line, e.g. "Played 2 hours ago". */
  caption?: string;
}

type CardStatus = 'playable' | 'maintenance' | 'coming-soon' | 'unavailable';

function resolveStatus(game: PlayerGameCardDto): CardStatus {
  if (game.availabilityState === 'MAINTENANCE') return 'maintenance';
  if (game.availabilityState === 'COMING_SOON') return 'coming-soon';
  if (game.availabilityState === 'DISABLED') return 'unavailable';
  return game.engineRegistered ? 'playable' : 'coming-soon';
}

const STATUS_LABEL: Record<Exclude<CardStatus, 'playable'>, string> = {
  maintenance: 'Maintenance',
  'coming-soon': 'Coming soon',
  unavailable: 'Unavailable',
};

function GameCardImpl({
  game,
  onToggleFavorite,
  favoritePending = false,
  variant = 'grid',
  caption,
}: GameCardProps) {
  const status = resolveStatus(game);
  const playable = status === 'playable';
  const categoryLabel = game.categoryName ?? game.category;
  const isRail = variant === 'rail';
  const gameLaunch = useGameLaunch();

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)] shadow-[var(--shadow-sm)]',
        'transition-[transform,box-shadow,border-color] duration-[var(--motion-base)] ease-out',
        'hover:border-[var(--player-border-glow)] hover:shadow-[var(--shadow-md)] motion-safe:hover:-translate-y-0.5',
        'focus-within:border-[var(--player-accent-electric-hover)] motion-safe:active:translate-y-0 motion-safe:active:scale-[0.985]',
      )}
    >
      <div className="relative aspect-video w-full overflow-hidden">
        <GameArt
          game={game}
          imgClassName={cn(
            'transition-transform duration-[var(--motion-base)] ease-out motion-safe:group-hover:scale-105',
            !playable && 'grayscale-[60%]',
          )}
        />

        {playable && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-[var(--motion-base)] group-hover:bg-[var(--bg-canvas)]/25 group-hover:opacity-100"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--player-accent-electric)] text-[var(--player-accent-electric-foreground)] shadow-[var(--shadow-lg)] motion-safe:scale-90 motion-safe:transition-transform motion-safe:group-hover:scale-100">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1.5">
          {isStarGameId(game.engineKey ?? game.slug) && (
            <span aria-label="Star collection" className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-950 shadow-sm">
              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
              Star
            </span>
          )}
          {isNewGame(game.engineKey ?? game.slug) && (
            <span aria-label="New release" className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-950 shadow-sm">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              New
            </span>
          )}
          {game.isFeatured && !isStarGameId(game.engineKey ?? game.slug) && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--status-gold)] backdrop-blur-sm">
              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
              Featured
            </span>
          )}
          {status !== 'playable' && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide backdrop-blur-sm',
                status === 'maintenance'
                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--text-secondary)]',
              )}
            >
              {status === 'maintenance' && <Wrench className="h-3 w-3" aria-hidden="true" />}
              {STATUS_LABEL[status]}
            </span>
          )}
        </div>
      </div>

      <div className={cn('flex flex-1 flex-col gap-1', isRail ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4')}>
        <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] sm:text-[11px]">
          {categoryLabel}
        </span>
        <h3
          className={cn(
            'line-clamp-1 font-[family-name:var(--font-display)] font-semibold tracking-tight text-[var(--text-primary)]',
            isRail ? 'text-sm' : 'text-sm sm:text-base',
          )}
        >
          {playable && gameLaunch ? (
            <button
              type="button"
              onClick={() => gameLaunch.openGameLaunch(game)}
              className={cn(
                'text-left outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[var(--radius-lg)] after:content-[""]',
                'focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[var(--player-accent-electric-hover)]',
              )}
            >
              {game.name}
            </button>
          ) : (
            <Link
              to={`/player/games/${game.slug}`}
              className={cn(
                // Stretched link: the whole card is one focusable, clickable target.
                'outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[var(--radius-lg)] after:content-[""]',
                'focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[var(--player-accent-electric-hover)]',
              )}
            >
              {game.name}
              {!playable && <span className="sr-only"> ({STATUS_LABEL[status]})</span>}
            </Link>
          )}
        </h3>
        {caption && (
          <p className="truncate text-[11px] text-[var(--text-muted)]">{caption}</p>
        )}
        {!isRail && game.description && (
          <p className="hidden text-xs leading-relaxed text-[var(--text-secondary)] sm:line-clamp-2">
            {game.description}
          </p>
        )}
        {(!isRail || playable) && (
          <div className="mt-auto flex items-center justify-between gap-2 pt-2" aria-hidden="true">
            <span
              className={cn(
                'inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold transition-colors',
                playable
                  ? 'bg-gradient-to-r from-[#80ffe1] to-[#61dcff] text-[#041621] group-hover:brightness-110'
                  : 'border border-[var(--border-strong)] text-[var(--text-secondary)]',
              )}
            >
              {playable ? (
                <>
                  <Play className="h-3 w-3 fill-current" />
                  Play now
                </>
              ) : status === 'maintenance' ? (
                'View notice'
              ) : (
                'View details'
              )}
            </span>
          </div>
        )}
      </div>

      {onToggleFavorite && (
        <button
          type="button"
          disabled={favoritePending}
          aria-label={
            game.isFavorite
              ? `Remove ${game.name} from favourites`
              : `Add ${game.name} to favourites`
          }
          aria-pressed={game.isFavorite}
          onClick={() => onToggleFavorite(game)}
          className={cn(
            'absolute right-1 top-1 z-[2] flex h-11 w-11 items-center justify-center rounded-full',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)] disabled:cursor-wait',
          )}
        >
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 shadow-[var(--shadow-sm)] backdrop-blur-sm transition-[transform,color] duration-[var(--motion-fast)] motion-safe:active:scale-90',
              game.isFavorite
                ? 'text-[var(--status-danger)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              favoritePending && 'opacity-60',
            )}
          >
            <Heart className={cn('h-4 w-4', game.isFavorite && 'fill-current')} aria-hidden="true" />
          </span>
        </button>
      )}
    </article>
  );
}

export const GameCard = memo(GameCardImpl);

export function GameCardSkeleton({ variant = 'grid' }: { variant?: 'grid' | 'rail' }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)]"
    >
      <div className="aspect-video w-full animate-pulse bg-[var(--bg-surface-muted)]" />
      <div className={cn('space-y-2', variant === 'rail' ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4')}>
        <div className="h-2.5 w-16 animate-pulse rounded bg-[var(--bg-surface-muted)]" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--bg-surface-muted)]" />
        {variant === 'grid' && (
          <div className="h-8 w-20 animate-pulse rounded-full bg-[var(--bg-surface-muted)]" />
        )}
      </div>
    </div>
  );
}
