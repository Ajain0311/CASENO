import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import type { PlayerGameCardDto } from '@caseno/shared';
import { GameArt } from '@/components/player/lobby/GameArt';
import { Button } from '@/components/ui/button';
import { getClientGameInfo } from '@/games/registry/game-client-registry';

interface GameLoadingScreenProps {
  game: Pick<PlayerGameCardDto, 'id' | 'slug' | 'name' | 'engineKey' | 'category' | 'thumbnailRef'>;
  error?: string | null;
  onRetry?: () => void;
  onCancel?: () => void;
}

export function GameLoadingScreen({
  game,
  error = null,
  onRetry,
  onCancel,
}: GameLoadingScreenProps) {
  const theme = getClientGameInfo(game.engineKey ?? game.slug)?.loadingTheme;

  return (
    <div
      data-testid="game-loading-screen"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#070b14] text-white"
      style={{
        height: '100dvh',
        background: theme?.bg ?? '#070b14',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Subtle ambient game artwork backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <GameArt
          game={game}
          imgClassName="h-full w-full scale-110 object-cover opacity-25 blur-xl motion-safe:animate-pulse"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070b14]/65 via-[#070b14]/82 to-[#070b14]" />
        <div
          className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: theme ? `${theme.accent}33` : 'color-mix(in srgb, var(--player-accent-electric) 20%, transparent)' }}
        />
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel and return"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/80 backdrop-blur-md transition hover:bg-black/60 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      )}

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center px-6 text-center">
        <div className="relative mb-4 aspect-video w-40 overflow-hidden rounded-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.6)] sm:w-48 [@media(max-height:440px)]:hidden">
          <GameArt game={game} imgClassName="h-full w-full object-cover" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {game.name}
        </h2>

        {error ? (
          <div className="mt-5 w-full rounded-2xl border border-rose-500/30 bg-rose-950/50 p-4 text-center backdrop-blur-md">
            <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-rose-400" aria-hidden="true" />
            <p className="text-sm text-rose-100">{error}</p>
            <div className="mt-4 flex items-center justify-center gap-2.5">
              {onRetry && (
                <Button type="button" size="sm" onClick={onRetry}>
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Try Again
                </Button>
              )}
              {onCancel && (
                <Button type="button" size="sm" variant="outline" onClick={onCancel}>
                  Back
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 flex w-full max-w-[240px] flex-col items-center gap-3">
            <p className="text-sm font-medium tracking-wide text-white/85">
              {theme?.tagline ?? 'Get Ready!'}
            </p>
            {/* Indeterminate lightweight progress bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full w-1/2 rounded-full motion-safe:animate-[pulse_1.2s_ease-in-out_infinite]"
                style={{
                  background: theme
                    ? `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary}, ${theme.accent})`
                    : 'linear-gradient(90deg, #8b5cf6, #fbbf24, #8b5cf6)',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
