import { useState } from 'react';
import type { PlayerGameCardDto } from '@caseno/shared';
import { cn } from '@/lib/utils';
import { getCategoryIcon } from './category-icons';
import { resolveGameArt } from './game-art';

interface GameArtProps {
  game: Pick<PlayerGameCardDto, 'thumbnailRef' | 'engineKey' | 'slug' | 'name' | 'category'>;
  /** Above-the-fold art (spotlight) loads eagerly; everything else is lazy. */
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0]![0]}${parts[1]![0]}` : name.slice(0, 2)).toUpperCase();
}

/**
 * Fills its (fixed-aspect, relatively positioned) parent. Art is decorative because the game
 * name is always rendered next to it, so `alt` is empty. Missing or broken art falls back to a
 * token-based branded placeholder so every one of the catalog's games looks intentional.
 */
export function GameArt({ game, priority = false, className, imgClassName }: GameArtProps) {
  const src = resolveGameArt(game);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const Icon = getCategoryIcon(game.category);

  return (
    <div
      className={cn(
        'absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,var(--player-surface-interactive),var(--player-surface-hero))]',
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          width={640}
          height={400}
          onLoad={() => setLoadedSrc(src ?? null)}
          onError={() => setFailedSrc(src ?? null)}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-300',
            loadedSrc === src ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_30%_20%,var(--player-border-glow),transparent_60%)] p-3 text-center"
        >
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] sm:h-14 sm:w-14">
            <Icon className="h-6 w-6 text-[var(--text-secondary)] sm:h-7 sm:w-7" />
          </div>
          <span className="font-mono text-lg font-bold tracking-widest text-[var(--text-muted)]">
            {initials(game.name)}
          </span>
        </div>
      )}
    </div>
  );
}
