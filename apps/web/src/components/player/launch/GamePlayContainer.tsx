import { Component, Suspense, useCallback, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Maximize2, Minimize2, Pause, Play, RotateCcw, SlidersHorizontal, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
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
import { getClientGameInfo, getLazyGameComponent, resetGameModuleCache } from '@/games/registry/game-client-registry';
import { useViewportProfile } from '@/games/star-kit/viewport';
import type { AuthorizedGameSessionBoundary } from './launch-types';

interface GameErrorBoundaryProps {
  engineKey: string;
  onRetry: () => void;
  onExit: () => void;
  children: ReactNode;
}

interface GameErrorBoundaryState {
  hasError: boolean;
}

class GameErrorBoundary extends Component<GameErrorBoundaryProps, GameErrorBoundaryState> {
  public override state: GameErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): GameErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Keep game failures isolated from the app-level boundary.
  }

  public override componentDidUpdate(prevProps: GameErrorBoundaryProps): void {
    if (prevProps.engineKey !== this.props.engineKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  private handleRetry = () => {
    resetGameModuleCache(this.props.engineKey);
    this.setState({ hasError: false });
    this.props.onRetry();
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          data-testid="game-error-boundary"
          className="flex flex-1 items-center justify-center bg-[#060911] p-6 text-center text-white"
        >
          <div className="w-full max-w-xs rounded-2xl border border-rose-500/30 bg-[#111827] p-5 shadow-2xl">
            <AlertTriangle className="mx-auto mb-2.5 h-8 w-8 text-amber-400" aria-hidden="true" />
            <h3 className="text-base font-bold">Game problem</h3>
            <p className="mt-1.5 text-xs text-white/70">
              This game could not finish loading or hit an unexpected display problem.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Button type="button" size="sm" onClick={this.handleRetry} data-testid="game-boundary-retry-btn">
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Retry
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={this.props.onExit}>
                Leave Round
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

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
  const viewport = useViewportProfile(containerRef);
  const [fullscreen, setFullscreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => getAudioPreferences().masterMuted);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [rotateDirection, setRotateDirection] = useState<'landscape' | 'portrait' | null>(null);
  const [gameAttempt, setGameAttempt] = useState(0);

  const pausedRef = useRef(paused);
  const exitConfirmOpenRef = useRef(exitConfirmOpen);
  const preExitPausedRef = useRef(false);
  const serverPausedRef = useRef(false);
  const onPauseChangeRef = useRef(onPauseChange);
  const exitingViaConfirmRef = useRef(false);
  const historyPushedRef = useRef(false);

  pausedRef.current = paused;
  exitConfirmOpenRef.current = exitConfirmOpen;
  onPauseChangeRef.current = onPauseChange;

  const notifyPause = useCallback((nextPaused: boolean) => {
    if (serverPausedRef.current === nextPaused) return;
    serverPausedRef.current = nextPaused;
    onPauseChangeRef.current?.(nextPaused);
  }, []);

  useEffect(() => {
    return subscribeAudioPreferences((prefs) => {
      setMuted(prefs.masterMuted);
    });
  }, []);

  const info = getClientGameInfo(authorizedSession.engineKey);
  const LazyGame = getLazyGameComponent(authorizedSession.engineKey);
  const preferredOrientation = info?.orientation ?? 'any';

  // Lock document scroll & pull-to-refresh during active gameplay, preserving lobby scrollY
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const prevScrollY = window.scrollY;
    document.documentElement.classList.add('caseno-gameplay-lock');
    document.body.classList.add('caseno-gameplay-lock');
    return () => {
      document.documentElement.classList.remove('caseno-gameplay-lock');
      document.body.classList.remove('caseno-gameplay-lock');
      requestAnimationFrame(() => window.scrollTo(0, prevScrollY));
    };
  }, []);

  // Orientation detection strictly for compact phones (never constrain desktop/large displays)
  useEffect(() => {
    if (viewport.isDesktopWide || !viewport.isCompactPhone) {
      setRotateDirection(null);
      return;
    }
    if (preferredOrientation === 'landscape' && viewport.kind === 'phone-portrait') {
      setRotateDirection('landscape');
    } else if (preferredOrientation === 'portrait' && viewport.kind === 'phone-landscape') {
      setRotateDirection('portrait');
    } else {
      setRotateDirection(null);
      setRotateDismissed(false);
    }
  }, [preferredOrientation, viewport.isDesktopWide, viewport.isCompactPhone, viewport.kind]);

  useEffect(() => {
    if (!rotateDirection || rotateDismissed) return;
    const timer = window.setTimeout(() => setRotateDismissed(true), 3500);
    return () => window.clearTimeout(timer);
  }, [rotateDirection, rotateDismissed]);

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(
        document.fullscreenElement ||
          (document as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement,
      );
      setFullscreen(active);
      if (!active) {
        try {
          (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
        } catch {
          // Ignore unsupported orientation unlock
        }
      }
    };
    onFsChange();
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // Pause safely on background/visibility loss without auto-abandoning active sessions
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && !pausedRef.current) {
        setPaused(true);
        notifyPause(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [notifyPause]);

  // StrictMode-safe Android / browser back button handling (never pushes duplicate entries)
  useEffect(() => {
    const state = window.history.state as Record<string, unknown> | null;
    if (!state?.casenoPlaying && !historyPushedRef.current) {
      window.history.pushState({ ...(state ?? {}), casenoPlaying: true }, '');
      historyPushedRef.current = true;
    }

    const onPopState = () => {
      if (!exitConfirmOpenRef.current) {
        preExitPausedRef.current = pausedRef.current;
        setExitConfirmOpen(true);
        setPaused(true);
        notifyPause(true);
        // Keep playing guard on history stack so a second Back can dismiss or exit cleanly
        const curState = window.history.state as Record<string, unknown> | null;
        window.history.pushState({ ...(curState ?? {}), casenoPlaying: true }, '');
      } else {
        setExitConfirmOpen(false);
        const restorePaused = preExitPausedRef.current;
        setPaused(restorePaused);
        notifyPause(restorePaused);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      try {
        (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
      } catch {
        // Ignore
      }

      // If unmounting after normal completion (not confirmed exit), clear casenoPlaying marker
      if (!exitingViaConfirmRef.current) {
        const cur = window.history.state as Record<string, unknown> | null;
        if (cur?.casenoPlaying) {
          const next = { ...cur };
          delete next.casenoPlaying;
          window.history.replaceState(next, '');
        }
      }
    };
  }, [notifyPause]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    if (!el) return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      const active = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
      if (!active) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
        if (preferredOrientation === 'landscape' || preferredOrientation === 'portrait') {
          try {
            await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.(
              preferredOrientation,
            );
          } catch {
            // Orientation lock is optional and browser-gated
          }
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      }
    } catch {
      // CSS fullscreen fallback is already active via fixed inset-0 100dvh
    }
  }, [preferredOrientation]);

  const togglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      notifyPause(next);
      return next;
    });
  }, [notifyPause]);

  const handleConfirmExit = useCallback(() => {
    exitingViaConfirmRef.current = true;
    const cur = window.history.state as Record<string, unknown> | null;
    if (cur?.casenoPlaying) {
      const next = { ...cur };
      delete next.casenoPlaying;
      window.history.replaceState(next, '');
    }
    onExit();
  }, [onExit]);

  return (
    <div
      ref={containerRef}
      data-testid="gameplay-container"
      className="fixed inset-0 z-50 flex select-none flex-col overflow-hidden bg-[#060911] text-white touch-none"
      style={{
        height: '100dvh',

        overscrollBehavior: 'none',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {/* Compact non-obstructive top bar */}
      <div className="relative z-40 flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b101d]/90 px-2 py-0.5 backdrop-blur-sm">
        <span className="flex min-w-0 items-center gap-2 truncate text-xs font-semibold tracking-wide text-white/85 sm:text-sm">
          {rotateDirection && !rotateDismissed ? (
            <button type="button" data-testid="rotate-device-overlay" onClick={() => setRotateDismissed(true)}
              className="flex max-w-full items-center gap-1 text-xs text-cyan-200" aria-label="Dismiss orientation hint">
              <Smartphone className="h-3 w-3 shrink-0" />
              <span data-testid="rotate-continue-btn" className="truncate">Try {rotateDirection}</span>
              <X className="h-3 w-3 shrink-0" />
            </button>
          ) : (
            <>
              <span className="truncate">{gameName}</span>
              <span className="hidden rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] font-medium text-white/60 sm:inline-block">
                {viewport.kind === 'large-desktop'
                  ? 'Big Screen'
                  : viewport.kind === 'desktop'
                    ? 'Desktop'
                    : viewport.kind === 'tablet'
                      ? 'Tablet'
                      : 'Mobile'}
              </span>
            </>
          )}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={togglePause}
            aria-label={paused ? 'Resume game' : 'Pause game'}
            data-testid="gameplay-pause-btn"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15 sm:h-8 sm:w-8"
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
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15 sm:h-8 sm:w-8"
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
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15 sm:h-8 sm:w-8"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            data-testid="gameplay-fullscreen-btn"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/15 sm:h-8 sm:w-8"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              preExitPausedRef.current = pausedRef.current;
              setPaused(true);
              notifyPause(true);
              setExitConfirmOpen(true);
            }}
            aria-label="Exit game"
            data-testid="gameplay-exit-btn"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-200 transition hover:bg-rose-500/25 sm:h-8 sm:w-8"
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
      <div className="relative flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">
        {LazyGame ? (
          <GameErrorBoundary
            engineKey={authorizedSession.engineKey}
            onRetry={() => setGameAttempt((n) => n + 1)}
            onExit={handleConfirmExit}
          >
            <Suspense fallback={<LoadingState message="Get Ready!" />}>
              <LazyGame
                key={`${authorizedSession.sessionId}:${gameAttempt}`}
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
          </GameErrorBoundary>
        ) : (
          <p className="text-sm text-white/70">Game engine unavailable.</p>
        )}
      </div>

      {/* Exit confirmation modal */}
      {exitConfirmOpen && (
        <div
          data-testid="gameplay-exit-confirm"
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#111827] p-5 text-center shadow-2xl">
            <h3 className="text-base font-bold">Leave Round?</h3>
            <p className="mt-1.5 text-xs text-white/70">
              {authorizedSession.entryFee > 0 ? `Leaving now ends the round and costs ${authorizedSession.entryFee} coins.` : 'Leaving ends this practice round.'}
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="cancel-exit-btn"
                onClick={() => {
                  setExitConfirmOpen(false);
                  const restorePaused = preExitPausedRef.current;
                  setPaused(restorePaused);
                  notifyPause(restorePaused);
                }}
                className="flex-1 border-white/15 text-white hover:bg-white/10"
              >
                Resume
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmExit}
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
