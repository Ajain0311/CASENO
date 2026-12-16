import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Info, Play, Star, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import { cn } from '@/lib/utils';
import { GameArt } from './GameArt';
import { useGameLaunch } from '../launch/GameLaunchContext';

interface FeaturedSpotlightProps {
  games: readonly PlayerGameCardDto[];
}

/**
 * Featured-game spotlight carousel. No autoplay (WCAG 2.2.2): players move with the arrow
 * buttons, the slide dots, left/right keys, or a horizontal swipe. Only the active slide is
 * rendered, so inactive slides' art is never downloaded until shown. Renders nothing when the
 * administrator has not featured any game.
 */
export function FeaturedSpotlight({ games }: FeaturedSpotlightProps) {
  const [index, setIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const gameLaunch = useGameLaunch();
  const count = games.length;
  if (count === 0) return null;

  const safeIndex = Math.min(index, count - 1);
  const game = games[safeIndex]!;
  const go = (delta: number) => setIndex((safeIndex + delta + count) % count);
  const playable = game.availabilityState === 'PLAYABLE' && game.engineRegistered;
  const maintenance = game.availabilityState === 'MAINTENANCE';

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (count < 2) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') pointerStartX.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = pointerStartX.current;
    pointerStartX.current = null;
    if (start === null || count < 2) return;
    const dx = e.clientX - start;
    if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
  };

  const navButton =
    'flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 text-[var(--text-primary)] shadow-[var(--shadow-sm)] backdrop-blur-sm transition-colors hover:bg-[var(--bg-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]';

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured games"
      onKeyDown={onKeyDown}
      className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)] shadow-[var(--shadow-md)]"
    >
      {/* No `key`: keeping the slide mounted preserves keyboard focus on arrow-key navigation;
          GameArt fades the new image in on its own. */}
      <div
        role="group"
        aria-roledescription="slide"
        aria-live="polite"
        aria-label={`${safeIndex + 1} of ${count}: ${game.name}`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (pointerStartX.current = null)}
        className="relative grid min-h-[300px] touch-pan-y sm:min-h-[340px] lg:min-h-[380px]"
      >
        <div className="absolute inset-0">
          <GameArt game={game} priority />
        </div>
        {/* Scrim built from theme tokens so the copy stays legible in light and dark themes. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,var(--player-surface-card)_8%,color-mix(in_srgb,var(--player-surface-card)_80%,transparent)_45%,transparent_80%)] md:bg-[linear-gradient(to_right,var(--player-surface-card)_15%,color-mix(in_srgb,var(--player-surface-card)_75%,transparent)_45%,transparent_75%)]"
        />

        <div className="relative flex flex-col justify-end gap-3 p-5 pb-14 sm:p-7 sm:pb-16 md:max-w-[58%] md:justify-center md:pb-7 lg:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--status-gold)] backdrop-blur-sm">
              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
              Featured
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] backdrop-blur-sm">
              {game.categoryName ?? game.category}
            </span>
            {maintenance && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--status-warning)]">
                <Wrench className="h-3 w-3" aria-hidden="true" />
                Maintenance
              </span>
            )}
          </div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl">
            {game.name}
          </h2>
          {game.description && (
            <p className="line-clamp-2 max-w-prose text-sm leading-relaxed text-[var(--text-secondary)] sm:line-clamp-3 sm:text-base">
              {game.description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {playable && gameLaunch ? (
              <button
                type="button"
                onClick={() => gameLaunch.openGameLaunch(game)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold shadow-[var(--shadow-md)] transition-[background-color,transform] duration-[var(--motion-fast)] motion-safe:active:scale-95',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--player-surface-card)]',
                  'bg-[var(--player-accent-electric)] text-[var(--player-accent-electric-foreground)] hover:bg-[var(--player-accent-electric-hover)]',
                )}
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Play now
                <span className="sr-only">: {game.name}</span>
              </button>
            ) : (
              <Link
                to={`/player/games/${game.slug}`}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold shadow-[var(--shadow-md)] transition-[background-color,transform] duration-[var(--motion-fast)] motion-safe:active:scale-95',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--player-surface-card)]',
                  playable
                    ? 'bg-[var(--player-accent-electric)] text-[var(--player-accent-electric-foreground)] hover:bg-[var(--player-accent-electric-hover)]'
                    : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]',
                )}
              >
                {playable ? (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    Play now
                  </>
                ) : (
                  <>
                    <Info className="h-4 w-4" aria-hidden="true" />
                    View details
                  </>
                )}
                <span className="sr-only">: {game.name}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-3 pb-2 sm:px-5 sm:pb-3">
          <ol className="flex items-center" aria-label="Choose featured game">
            {games.map((g, i) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show ${g.name}`}
                  aria-current={i === safeIndex ? 'true' : undefined}
                  className="group/dot flex h-11 w-7 items-center justify-center focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      'block h-1.5 rounded-full transition-[width,background-color] duration-[var(--motion-base)] group-focus-visible/dot:ring-2 group-focus-visible/dot:ring-[var(--player-accent-electric-hover)] group-focus-visible/dot:ring-offset-2 group-focus-visible/dot:ring-offset-[var(--player-surface-card)]',
                      i === safeIndex
                        ? 'w-5 bg-[var(--player-accent-electric)]'
                        : 'w-1.5 bg-[var(--text-muted)]/50 group-hover/dot:bg-[var(--text-muted)]',
                    )}
                  />
                </button>
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-2">
            <button type="button" className={navButton} onClick={() => go(-1)} aria-label="Previous featured game">
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" className={navButton} onClick={() => go(1)} aria-label="Next featured game">
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
