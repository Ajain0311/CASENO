import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import { GameCard, GameCardSkeleton } from '@/components/player/GameCard';
import { cn } from '@/lib/utils';

interface GameRailProps {
  title: string;
  icon?: ReactNode;
  games: readonly PlayerGameCardDto[];
  loading?: boolean;
  action?: { to: string; label: string };
  onToggleFavorite?: (game: PlayerGameCardDto) => void;
  isFavoritePending?: (gameId: string) => boolean;
  captionFor?: (game: PlayerGameCardDto) => string | undefined;
  emptyMessage?: string;
}

const ITEM_CLASS =
  'w-[44%] shrink-0 snap-start min-[480px]:w-[31%] md:w-[23.5%] lg:w-[18.6%] xl:w-[15.6%]';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Horizontal, snap-scrolling row of compact game cards (swipe on touch, arrow buttons on desktop). */
export function GameRail({
  title,
  icon,
  games,
  loading = false,
  action,
  onToggleFavorite,
  isFavoritePending,
  captionFor,
  emptyMessage,
}: GameRailProps) {
  const headingId = useId();
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollState, games.length, loading]);

  const scrollBy = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * el.clientWidth * 0.85,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  if (!loading && games.length === 0 && !emptyMessage) return null;

  const arrowClass =
    'hidden h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--player-surface-card)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)] disabled:cursor-default disabled:opacity-40 md:flex';

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg"
        >
          {icon}
          {title}
        </h2>
        <div className="flex items-center gap-1.5">
          {action && (
            <Link
              to={action.to}
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] px-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]"
            >
              {action.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          {games.length > 0 && (
            <>
              <button
                type="button"
                className={arrowClass}
                onClick={() => scrollBy(-1)}
                disabled={!canScroll.left}
                aria-label={`Scroll ${title} left`}
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={arrowClass}
                onClick={() => scrollBy(1)}
                disabled={!canScroll.right}
                aria-label={`Scroll ${title} right`}
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div aria-hidden="true" className="flex gap-3 overflow-hidden sm:gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={ITEM_CLASS}>
              <GameCardSkeleton variant="rail" />
            </div>
          ))}
        </div>
      ) : games.length === 0 ? (
        <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] px-4 py-5 text-sm text-[var(--text-secondary)]">
          {emptyMessage}
        </p>
      ) : (
        <ul
          ref={scrollerRef}
          role="list"
          onScroll={updateScrollState}
          className={cn(
            // Vertical padding keeps hover lift/shadow from being clipped by the scroller.
            '-mx-3 -my-2 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-3 px-3 py-2 sm:mx-0 sm:scroll-px-0 sm:gap-4 sm:px-0',
            '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          )}
        >
          {games.map((game) => (
            <li key={game.id} className={ITEM_CLASS}>
              <GameCard
                game={game}
                variant="rail"
                caption={captionFor?.(game)}
                onToggleFavorite={onToggleFavorite}
                favoritePending={isFavoritePending?.(game.id) ?? false}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
