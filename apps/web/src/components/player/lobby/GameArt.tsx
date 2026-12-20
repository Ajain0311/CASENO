import { useEffect, useState } from 'react';
import type { PlayerGameCardDto } from '@caseno/shared';
import { getGamePreview } from '@/games/registry/game-client-registry';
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

function withRetryQuery(src: string, attempt: number): string {
  if (attempt <= 0 || src.startsWith('data:') || src.startsWith('blob:')) return src;
  return `${src}${src.includes('?') ? '&' : '?'}_retry=${attempt}`;
}

/**
 * Fills its (fixed-aspect, relatively positioned) parent. Art is decorative because the game
 * name is always rendered next to it, so `alt` is empty. Missing or broken art retries twice
 * with backoff, then falls back to a token-based branded placeholder.
 */
export function GameArt({ game, priority = false, className, imgClassName }: GameArtProps) {
  const src = resolveGameArt(game);
  const previewSrc = getGamePreview(game.engineKey ?? game.slug);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [retryState, setRetryState] = useState<{ src: string | undefined; attempt: number }>({
    src,
    attempt: 0,
  });

  useEffect(() => {
    setRetryState({ src, attempt: 0 });
    setFailedSrc(null);
    setLoadedSrc(null);
    setPreviewLoaded(false);
    setPreviewFailed(false);
  }, [src, previewSrc]);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const activeAttempt = retryState.src === src ? retryState.attempt : 0;
  const activeSrc = src ? withRetryQuery(src, activeAttempt) : undefined;
  const showImage = Boolean(activeSrc) && failedSrc !== src;
  const showPreview = Boolean(previewSrc) && !reducedMotion && !previewFailed;
  const Icon = getCategoryIcon(game.category);

  const handleImageError = () => {
    if (!src) return;
    if (activeAttempt < 2) {
      const nextAttempt = activeAttempt + 1;
      window.setTimeout(() => {
        setRetryState((prev) => (prev.src === src ? { src, attempt: nextAttempt } : prev));
      }, 350 * nextAttempt);
      return;
    }
    setFailedSrc(src);
  };

  return (
    <div
      className={cn(
        'absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,var(--player-surface-interactive),var(--player-surface-hero))]',
        className,
      )}
    >
      {showImage ? (
        <>
          <img
            key={activeSrc}
            src={activeSrc}
            alt=""
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            width={640}
            height={400}
            onLoad={() => setLoadedSrc(src ?? null)}
            onError={handleImageError}
            className={cn(
              'h-full w-full object-cover transition-opacity duration-300',
              loadedSrc === src ? 'opacity-100' : 'opacity-0',
              imgClassName,
            )}
          />
          {showPreview ? (
            <img
              src={previewSrc}
              alt=""
              loading="lazy"
              decoding="async"
              width={320}
              height={200}
              onLoad={() => setPreviewLoaded(true)}
              onError={() => setPreviewFailed(true)}
              className={cn(
                'pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-500',
                previewLoaded ? 'opacity-100' : 'opacity-0',
                imgClassName,
              )}
            />
          ) : null}
        </>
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
