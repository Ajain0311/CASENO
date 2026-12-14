import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, SlidersHorizontal, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import { normalizeDifficultyLabel } from '@caseno/shared/gaming/types';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/states';
import { AudioSettingsPanel } from '@/components/player/AudioSettingsPanel';
import {
  getAudioPreferences,
  setAudioPreferences,
  subscribeAudioPreferences,
} from '@/games/audio/AudioPreferences';
import { playSound } from '@/games/audio/SoundLibrary';
import { getClientGameInfo, getLazyGameComponent } from '@/games/registry/game-client-registry';
import type { AuthorizedGameSessionBoundary } from './launch-types';

interface GamePlayContainerProps {
  gameName: string;
  authorizedSession: AuthorizedGameSessionBoundary;
  onPauseChange?: (nextPaused: boolean) => void;
  onSubmitCompletion: (payload: Record<string, unknown>) => void;
  onExit: () => void;
}

export function GamePlayContainer({
  gameName,
  authorizedSession,
  onPauseChange,
  onSubmitCompletion,
  onExit,
}: GamePlayContainerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => getAudioPreferences().masterMuted);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  useEffect(() => {
    return subscribeAudioPreferences((prefs) => {
      setMuted(prefs.masterMuted);
    });
  }, []);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [needsRotate, setNeedsRotate] = useState(false);

  const info = getClientGameInfo(authorizedSession.engineKey);
  const LazyGame = getLazyGameComponent(authorizedSession.engineKey);
  const preferredOrientation = info?.orientation ?? 'any';

  useEffect(() => {
    const checkOrientation = () => {
      const mobile = window.innerWidth < 768;
      const portrait = window.innerHeight > window.innerWidth;
      setNeedsRotate(mobile && preferredOrientation === 'landscape' && portrait);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, [preferredOrientation]);

  useEffect(() => {
    const onFsChange = () => {
      setFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Handle Android / browser back button cleanly
  useEffect(() => {
    window.history.pushState({ casenoPlaying: true }, '');
    const onPopState = () => {
      setExitConfirmOpen(true);
      setPaused(true);
      onPauseChange?.(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [onPauseChange]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // CSS fullscreen fallback is already active via fixed inset-0 100dvh
    }
  }, []);

  const togglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      onPauseChange?.(next);
      return next;
    });
  }, [onPauseChange]);

  return (
    <div
      ref={containerRef}
      data-testid="gameplay-container"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#060911] text-white"
      style={{
        height: '100dvh',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {/* Compact non-obstructive top bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b101d]/90 px-3 py-1.5 backdrop-blur-sm">
        <span className="truncate text-xs font-semibold tracking-wide text-white/85 sm:text-sm">
          {gameName}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePause}
            aria-label={paused ? 'Resume game' : 'Pause game'}
            data-testid="gameplay-pause-btn"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setAudioPreferences({ masterMuted: next });
              if (!next) {
                playSound('ui.toggle');
              }
            }}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            data-testid="gameplay-mute-btn"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('ui.tap');
              setAudioMenuOpen((o) => !o);
            }}
            aria-label="Audio settings"
            aria-expanded={audioMenuOpen}
            data-testid="gameplay-audio-settings-btn"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15 sm:flex"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setPaused(true);
              onPauseChange?.(true);
              setExitConfirmOpen(true);
            }}
            aria-label="Exit game"
            data-testid="gameplay-exit-btn"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-200 transition hover:bg-rose-500/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact audio settings popover */}
      {audioMenuOpen && (
        <div
          className="fixed right-3 top-12 z-[60] w-80 max-w-[calc(100vw-1.5rem)]"
          data-testid="gameplay-audio-popover"
        >
          <AudioSettingsPanel
            compact
            onClose={() => setAudioMenuOpen(false)}
          />
        </div>
      )}

      {/* Game canvas viewport */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-1 sm:p-2">
        {LazyGame ? (
          <Suspense fallback={<LoadingState message="Get Ready!" />}>
            <LazyGame
              seed={authorizedSession.initSeed}
              difficulty={normalizeDifficultyLabel(authorizedSession.difficulty)}
              configSnapshot={authorizedSession.configSnapshot}
              targetScore={authorizedSession.targetScore}
              entryFee={authorizedSession.entryFee}
              paused={paused}
              muted={muted}
              fullscreen={true}
              onComplete={onSubmitCompletion}
            />
          </Suspense>
        ) : (
          <p className="text-sm text-white/70">Game engine unavailable.</p>
        )}
      </div>

      {/* Rotate device overlay when landscape is preferred on portrait mobile */}
      {needsRotate && !rotateDismissed && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#060911]/95 px-6 text-center backdrop-blur-md">
          <Smartphone className="mb-3 h-10 w-10 rotate-90 text-violet-400" aria-hidden="true" />
          <h3 className="text-lg font-bold">Rotate Your Device</h3>
          <p className="mt-1 max-w-xs text-sm text-white/70">
            This game plays best in landscape mode.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setRotateDismissed(true)}
            className="mt-4 border-white/20 text-white hover:bg-white/10"
          >
            Continue Anyway
          </Button>
        </div>
      )}

      {/* Exit confirmation modal */}
      {exitConfirmOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#111827] p-5 text-center shadow-2xl">
            <h3 className="text-base font-bold">Leave Round?</h3>
            <p className="mt-1.5 text-xs text-white/70">
              Exiting now will end your current round.
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setExitConfirmOpen(false);
                  setPaused(false);
                  onPauseChange?.(false);
                }}
                className="flex-1 border-white/15 text-white hover:bg-white/10"
              >
                Resume
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={onExit}
                data-testid="confirm-exit-btn"
                className="flex-1 bg-rose-600 text-white hover:bg-rose-500"
              >
                Leave
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
