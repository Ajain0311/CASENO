import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type {
  FreePlayDifficulty,
  GameSessionCompletionResponseDto,
  PlayerGameDetailDto,
} from '@caseno/shared';
import { normalizeDifficultyLabel } from '@caseno/shared/gaming/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/states';
import { getClientGameInfo, getLazyGameComponent } from '@/games/registry/game-client-registry';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import {
  checkCoinAffordability,
  type WalletBalanceFields,
} from '@/lib/wallet-balance';

export interface AuthorizedGameSessionBoundary {
  sessionId: string;
  referenceCode?: string;
  engineKey: string;
  configVersion: number;
  difficulty: FreePlayDifficulty;
  initSeed: string;
  configSnapshot: Record<string, unknown>;
  expiresAt: string;
}

interface GameLaunchShellProps {
  game: PlayerGameDetailDto;
  selectedDifficulty: FreePlayDifficulty;
  selectedFeeOptionIndex?: number;
  onSelectFeeOptionIndex?: (idx: number) => void;
  authorizedSession?: AuthorizedGameSessionBoundary | null;
  completionResult?: GameSessionCompletionResponseDto | null;
  personalBestScore?: number;
  wallet?: WalletBalanceFields | null;
  balanceLoading?: boolean;
  loading?: boolean;
  submittingResult?: boolean;
  error?: string | null;
  onStartSession?: () => void;
  onPauseChange?: (nextPaused: boolean) => void;
  onSubmitCompletion?: (payload: Record<string, unknown>) => void;
  onAbandonSession?: () => void;
  onPlayAgain?: () => void;
  onRetry?: () => void;
}

/**
 * Reusable Player Game Launch & Session Shell.
 * Dynamically lazy-loads ONLY the active registered game engine chunk on demand,
 * enforces server-authorized session boundaries, and never creates wallet mutations.
 */
export function GameLaunchShell({
  game,
  selectedDifficulty,
  selectedFeeOptionIndex = 2,
  onSelectFeeOptionIndex,
  authorizedSession = null,
  completionResult = null,
  personalBestScore,
  wallet = null,
  balanceLoading = false,
  loading = false,
  submittingResult = false,
  error = null,
  onStartSession,
  onPauseChange,
  onSubmitCompletion,
  onAbandonSession,
  onPlayAgain,
  onRetry,
}: GameLaunchShellProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [rotateOverlayDismissed, setRotateOverlayDismissed] = useState(false);
  const [isLandscapePhone, setIsLandscapePhone] = useState(false);
  const [iosHomeHintDismissed, setIosHomeHintDismissed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [finishSignal, setFinishSignal] = useState(0);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  const isPlaying = Boolean(authorizedSession && !completionResult);
  const isAnyFullscreen = fullscreen || pseudoFullscreen;
  const showIosA2hsHint =
    !iosHomeHintDismissed &&
    typeof window !== 'undefined' &&
    /iPhone|iPad|iPod/i.test(navigator.userAgent) &&
    !(window.navigator as unknown as { standalone?: boolean }).standalone;

  const resolvedEngineKey = authorizedSession?.engineKey ?? game.engineKey ?? game.slug;
  const LazyGame = game.isPlayable ? getLazyGameComponent(resolvedEngineKey) : null;
  const cfg = (game.gameConfig ?? {}) as Record<string, unknown>;
  const rawOpts = Array.isArray(cfg.entryFeeOptions)
    ? cfg.entryFeeOptions.filter((v): v is number => typeof v === 'number' && v > 0)
    : [];
  const feeOptions = rawOpts.length === 4 ? rawOpts : [10, 20, 50, 100];
  const rawTargets = Array.isArray(cfg.targetScoreByFee)
    ? cfg.targetScoreByFee.filter((v): v is number => typeof v === 'number' && v >= 100)
    : [];
  const targetOptions = rawTargets.length === 4 ? rawTargets : [2500, 5000, 7500, 12000];
  const safeIdx =
    selectedFeeOptionIndex >= 0 && selectedFeeOptionIndex < feeOptions.length
      ? selectedFeeOptionIndex
      : 2;
  const selectedFee = feeOptions[safeIdx] ?? 50;
  const selectedTarget = targetOptions[safeIdx] ?? 7500;
  const settlementOn = cfg.walletSettlementEnabled === true && cfg.gameMode === 'COMPETITIVE';
  const cfgNum = (key: string, fallback: number) =>
    typeof cfg[key] === 'number' ? (cfg[key] as number) : fallback;
  const jellyPenalty = cfgNum('jellyfishPenalty', 200);
  const jellyJamSec = (cfgNum('jellyfishJamMs', 1200) / 1000).toFixed(1);
  const octopusPoints = cfgNum('octopusScoreValue', 350);
  const roundSeconds = cfgNum('sessionDurationSeconds', 180);
  const clientInfo = getClientGameInfo(resolvedEngineKey);
  const needsLandscape = clientInfo?.orientation === 'landscape';
  const needsPortrait = clientInfo?.orientation === 'portrait';
  const roundLabel =
    Math.round(roundSeconds / 60) >= 1 ? `${Math.round(roundSeconds / 60)} min` : `${roundSeconds}s`;
  const novaLives = cfgNum('startLives', 3);
  const novaBombs = cfgNum('startBombs', 2);
  const affordability = settlementOn
    ? checkCoinAffordability({
        wallet,
        isLoading: balanceLoading,
        requiredAmount: selectedFee,
        actionLabel: 'This round',
      })
    : null;
  const startBlockedByBalance = Boolean(affordability && !affordability.canProceed);

  const canonicalDifficulty = normalizeDifficultyLabel(
    authorizedSession?.difficulty ?? selectedDifficulty,
  );

  const enterFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    const reqFs =
      el.requestFullscreen?.bind(el) ??
      (el as unknown as { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen?.bind(el);

    if (reqFs) {
      try {
        await reqFs();
        setFullscreen(true);
        try {
          await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape');
        } catch {
          // Orientation lock is optional on desktop/unsupported browsers
        }
        window.dispatchEvent(new Event('resize'));
        return;
      } catch {
        // Fall through to CSS pseudo-fullscreen (e.g. iOS Safari)
      }
    }

    setPseudoFullscreen(true);
    window.dispatchEvent(new Event('resize'));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const isNativeFs = Boolean(
      document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement,
    );

    if (isNativeFs || pseudoFullscreen) {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else if ((document as unknown as { webkitExitFullscreen?: () => Promise<void> }).webkitExitFullscreen) {
          await (document as unknown as { webkitExitFullscreen: () => Promise<void> }).webkitExitFullscreen();
        }
      } catch {
        // ignore
      }
      try {
        (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
      } catch {
        // ignore
      }
      setFullscreen(false);
      setPseudoFullscreen(false);
      window.dispatchEvent(new Event('resize'));
      return;
    }

    await enterFullscreen();
  }, [pseudoFullscreen, enterFullscreen]);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement
      ) {
        await (document as unknown as { webkitExitFullscreen: () => Promise<void> }).webkitExitFullscreen();
      }
    } catch {
      // ignore
    }
    try {
      (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
    } catch {
      // ignore
    }
    setFullscreen(false);
    setPseudoFullscreen(false);
    window.dispatchEvent(new Event('resize'));
  }, []);

  // Fullscreen must be requested synchronously inside the click so browsers allow it.
  const launchRound = (start: (() => void) | undefined) => {
    if (!start) return;
    if (!isAnyFullscreen) {
      void enterFullscreen();
    }
    start();
  };
  const handlePlayClick = () => launchRound(onStartSession);
  const handlePlayAgainClick = () => launchRound(onPlayAgain);

  const requestExit = () => {
    if (settlementOn) {
      setExitConfirmOpen(true);
    } else {
      setFinishSignal((n) => n + 1);
    }
  };

  // A new round (or a result screen) must never inherit the previous round's paused / confirm state.
  const sessionId = authorizedSession?.sessionId;
  useEffect(() => {
    setPaused(false);
    setExitConfirmOpen(false);
  }, [sessionId, completionResult]);

  const handleTogglePause = useCallback(() => {
    const next = !paused;
    setPaused(next);
    onPauseChange?.(next);
  }, [paused, onPauseChange]);

  useEffect(() => {
    const updateOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortraitMobile(portrait);
      const landscapePhone = window.innerWidth > window.innerHeight && window.innerHeight < 500;
      setIsLandscapePhone(landscapePhone);
      if (!portrait && !landscapePhone) setRotateOverlayDismissed(false);
    };
    const handleFsChange = () => {
      const active = Boolean(
        document.fullscreenElement ||
          (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement,
      );
      setFullscreen(active);
      if (!active) {
        try {
          (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
        } catch {
          // ignore
        }
      }
      window.dispatchEvent(new Event('resize'));
    };

    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);

    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    if (!isPlaying && !pseudoFullscreen) return;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    const prevBodyTouch = document.body.style.touchAction;
    const prevBodyOverflow = document.body.style.overflow;

    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overscrollBehavior = 'none';
    document.body.style.touchAction = 'none';
    if (pseudoFullscreen) {
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      document.body.style.touchAction = prevBodyTouch;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isPlaying, pseudoFullscreen]);

  useEffect(() => {
    if (!isPlaying) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        handleTogglePause();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlaying, handleTogglePause, toggleFullscreen]);

  // If the round could not start (error, insufficient balance), don't leave the player trapped
  // in an empty fullscreen error screen.
  useEffect(() => {
    if (error && !authorizedSession && (fullscreen || pseudoFullscreen)) {
      void exitFullscreen();
    }
  }, [error, authorizedSession, fullscreen, pseudoFullscreen, exitFullscreen]);

  return (
    <section
      ref={containerRef}
      aria-label="Game launch container"
      className={
        isAnyFullscreen
          ? 'fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--player-surface-card)] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] touch-none overscroll-none'
          : 'relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)]'
      }
    >
      {/* Top Toolbar */}
      <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] ${isAnyFullscreen ? 'px-3 py-1.5' : 'px-4 py-2.5'}`}>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Gamepad2 className="h-4 w-4 text-[var(--player-accent-electric)]" />
          <span className="font-semibold text-[var(--text-primary)]">{game.name}</span>
          {!settlementOn && <Badge variant="neutral">Practice mode</Badge>}
          {personalBestScore !== undefined && personalBestScore > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
              <Trophy className="h-3 w-3 text-[var(--status-gold)]" aria-hidden="true" />
              Best: {personalBestScore}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </Button>
          {authorizedSession && !completionResult && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleTogglePause}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Resume' : 'Pause'}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void toggleFullscreen()}
            aria-label={isAnyFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isAnyFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
          {authorizedSession && !completionResult && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={requestExit}
              disabled={submittingResult}
            >
              <X className="h-3.5 w-3.5" />
              Exit
            </Button>
          )}
        </div>
      </div>

      {/* Main Arena / Pre-Launch / Completion */}
      <div className={isAnyFullscreen ? 'flex flex-1 min-h-0 flex-col p-2 sm:p-3' : 'p-4 sm:p-6'}>
        {loading || submittingResult ? (
          <LoadingState
            message={
              submittingResult
                ? 'Validating session result with server...'
                : 'Authorizing server free-play session...'
            }
          />
        ) : error ? (
          <div className="mx-auto flex min-h-[220px] max-w-md flex-col items-center justify-center gap-2.5 text-center">
            <AlertTriangle className="h-7 w-7 text-[var(--status-danger)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Session Action Required
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {onRetry && (
                <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              )}
              {authorizedSession && !completionResult && onAbandonSession && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onAbandonSession();
                    void exitFullscreen();
                  }}
                >
                  Leave round
                </Button>
              )}
            </div>
          </div>
        ) : game.maintenanceMode ? (
          <div className="mx-auto flex min-h-[220px] max-w-md flex-col items-center justify-center gap-2 text-center">
            <Badge variant="warning">Scheduled Maintenance</Badge>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Game Under Maintenance
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              This title is temporarily unavailable while configuration updates are reviewed.
            </p>
          </div>
        ) : !game.isPlayable || !LazyGame ? (
          <div className="mx-auto flex min-h-[220px] max-w-md flex-col items-center justify-center gap-2.5 text-center">
            <Badge variant="neutral">Not Playable / Unregistered</Badge>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Engine Unavailable for Launch
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Only registered, Super-Admin-enabled free-play engines can launch interactive sessions.
            </p>
          </div>
        ) : completionResult ? (
          <div className="mx-auto max-w-lg space-y-4 rounded-[var(--radius-lg)] border border-[var(--player-border-glow)] bg-[var(--player-surface-hero)] p-6 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge
                variant={
                  completionResult.result.validationStatus === 'VERIFIED'
                    ? 'success'
                    : completionResult.result.validationStatus === 'FLAGGED'
                      ? 'warning'
                      : completionResult.result.validationStatus === 'CLIENT_REPORTED'
                        ? 'neutral'
                        : 'danger'
                }
              >
                {completionResult.result.validationStatus === 'VERIFIED'
                  ? 'Score Verified'
                  : completionResult.result.validationStatus === 'FLAGGED'
                    ? 'Round Checked'
                    : completionResult.result.validationStatus === 'CLIENT_REPORTED'
                      ? 'Score Recorded'
                      : 'Round Invalid'}
              </Badge>
              {completionResult.isNewPersonalBest && (
                <Badge variant="warning">New Personal Best!</Badge>
              )}
            </div>

            <div>
              <p
                className={`text-2xl font-extrabold tracking-wide ${
                  completionResult.result.outcome === 'WIN'
                    ? 'text-[var(--status-success)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {completionResult.result.outcome === 'WIN'
                  ? 'YOU WIN!'
                  : completionResult.result.validationStatus === 'REJECTED'
                    ? 'ROUND INVALID'
                    : completionResult.result.validationStatus === 'FLAGGED'
                      ? 'ROUND UNDER REVIEW'
                      : 'ROUND OVER'}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Goal: {(completionResult.session.targetScore ?? selectedTarget).toLocaleString()} pts
              </p>
              <p className="mt-1 font-mono text-4xl font-bold text-[var(--text-primary)]">
                {completionResult.result.validatedScore}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Duration: {completionResult.result.durationSeconds}s • Personal Best:{' '}
                <strong className="text-[var(--text-primary)]">
                  {completionResult.personalBestScore}
                </strong>
              </p>
              {completionResult.session.settlementStatus &&
                completionResult.session.settlementStatus !== 'NONE' && (
                  <p className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    {completionResult.session.settlementStatus === 'SETTLED_WIN'
                      ? `Wallet Settled: +${completionResult.session.payoutAmount ?? 0} Coins (Entry ${completionResult.session.entryFee ?? 0} Coins)`
                      : completionResult.session.settlementStatus === 'SETTLED_LOSS'
                        ? `Wallet Settled: -${completionResult.session.entryFee ?? 0} Coins (Goal ${completionResult.session.targetScore ?? 1000} pts)`
                        : completionResult.session.settlementStatus === 'HELD'
                          ? `Payout Held Pending Admin Review (Entry ${completionResult.session.entryFee ?? 0} Coins)`
                          : `Entry Refunded (${completionResult.session.settlementStatus})`}
                  </p>
                )}
              {completionResult.result.validationStatus === 'REJECTED' && (
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                  We couldn&apos;t verify this round, so no result was recorded and any entry was
                  returned.
                </p>
              )}
              {completionResult.result.validationStatus === 'FLAGGED' && (
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                  This round is getting a quick check before it is finalised.
                </p>
              )}
            </div>

            {completionResult.newlyUnlockedAchievements.length > 0 && (
              <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Award className="h-4 w-4 text-[var(--status-gold)]" aria-hidden="true" />
                  Unlocked Non-Monetary Achievements
                </p>
                {completionResult.newlyUnlockedAchievements.map((ach) => (
                  <div key={ach.achievementId} className="flex items-center justify-between text-xs">
                    <span>{ach.title}</span>
                    <Badge variant="success">+{ach.points} pts</Badge>
                  </div>
                ))}
              </div>
            )}

            {affordability?.message && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-[var(--status-danger-fg)]"
              >
                {affordability.message}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {onPlayAgain && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={loading || startBlockedByBalance}
                  onClick={handlePlayAgainClick}
                >
                  <Play className="h-3.5 w-3.5" />
                  {affordability?.isChecking ? 'Checking balance…' : 'Play Again'}
                </Button>
              )}
              <Button asChild variant="outline" size="sm">
                <Link to="/player/games" onClick={() => void exitFullscreen()}>
                  Return to Lobby
                </Link>
              </Button>
            </div>
          </div>
        ) : !authorizedSession ? (
          <div className="mx-auto flex min-h-[240px] max-w-md flex-col items-center justify-center gap-3 text-center">
            {!settlementOn && <Badge variant="neutral">Practice mode</Badge>}
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              Ready to Play
            </h3>
            <div className="w-full space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-xs">
              {settlementOn && affordability?.availableBalance !== null && (
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Available Balance:{' '}
                  <strong className="font-mono text-[var(--text-primary)]">
                    {affordability?.availableBalance} VC
                  </strong>
                </p>
              )}
              {!settlementOn && (
                <p className="text-[12px] leading-snug text-[var(--text-secondary)]">
                  Free practice round: no coins are used or won. Reach{' '}
                  <strong className="font-mono text-[var(--text-primary)]">{selectedTarget.toLocaleString()}+ pts</strong>{' '}
                  to beat the goal.
                </p>
              )}
              <div className={`flex flex-wrap items-center justify-center gap-2 ${!settlementOn ? 'hidden' : ''}`}>
                {feeOptions.map((fee, idx) => {
                  const feeCheck = settlementOn
                    ? checkCoinAffordability({
                        wallet,
                        isLoading: balanceLoading,
                        requiredAmount: fee,
                        actionLabel: 'This round',
                      })
                    : null;
                  const feeDisabled = !settlementOn || Boolean(feeCheck && (feeCheck.isChecking || !feeCheck.canProceed));
                  return (
                    <Button
                      key={fee}
                      type="button"
                      size="sm"
                      disabled={feeDisabled}
                      title={!settlementOn ? 'Coming soon' : feeCheck?.message ?? undefined}
                      variant={safeIdx === idx && settlementOn ? 'primary' : 'outline'}
                      onClick={() => onSelectFeeOptionIndex?.(idx)}
                    >
                      {fee} Coins {!settlementOn ? '· Coming soon' : feeCheck && !feeCheck.isChecking && !feeCheck.canProceed ? '(Insufficient)' : ''}
                    </Button>
                  );
                })}
              </div>
              <p className={`font-mono text-[11px] font-semibold text-[var(--text-primary)] ${!settlementOn ? 'hidden' : ''}`}>
                Win: {selectedTarget}+ pts &rarr; +{selectedFee * 2} (2x) | Lose: -{selectedFee}
              </p>
              {settlementOn && affordability?.message && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-medium text-[var(--status-danger-fg)]"
                >
                  {affordability.message}
                </p>
              )}
              {settlementOn &&
                affordability &&
                !affordability.isChecking &&
                affordability.availableBalance !== null &&
                feeOptions.some((f) => f > (affordability.availableBalance ?? 0)) && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Disabled fee tiers exceed your available balance ({affordability.availableBalance} coins).
                  </p>
                )}
            </div>
            <ul className="w-full space-y-1 text-left text-[11px] leading-snug text-[var(--text-secondary)]">
              {clientInfo?.isTick ? (
                <>
                  {clientInfo.howTo.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                  <li>Reach the goal within {roundLabel}. Your score is re-checked by the server from your moves.</li>
                </>
              ) : resolvedEngineKey === 'nova-raid' ? (
                <>
                  <li>
                    Steer up and down (your ship fires automatically). Survive {roundLabel} with {novaLives} lives and reach the goal.
                  </li>
                  <li>
                    Grab <strong className="text-[var(--text-primary)]">P</strong> power, <strong className="text-[var(--text-primary)]">S</strong> shield and <strong className="text-[var(--text-primary)]">B</strong> bomb pickups. You start with {novaBombs} nova bombs that clear enemy fire.
                  </li>
                  <li>Quick kills build a combo. Beat the mothership for a big bonus; surviving lives add points at the end.</li>
                </>
              ) : resolvedEngineKey === 'fruit-catch' ? (
                <>
                  <li>Drag the basket left and right to catch falling fruit. Chains of catches build a combo multiplier.</li>
                  <li>Golden stars are worth a lot. Bombs cost a life, and so does every {cfgNum('missesPerLife', 5)} missed fruits.</li>
                  <li>Reach the goal within {roundLabel}. Lives left at the end add bonus points.</li>
                </>
              ) : resolvedEngineKey === 'brick-blitz' ? (
                <>
                  <li>Drag the paddle to keep the ball alive. Where it lands on the paddle steers the angle.</li>
                  <li>Break bricks to score; consecutive breaks without touching the paddle raise your combo. Clear a wall to advance a level.</li>
                  <li>Losing the ball costs a life. Reach the goal within {roundLabel}.</li>
                </>
              ) : resolvedEngineKey === 'disc-duel' ? (
                <>
                  <li>You play the dark discs and move first. Trap house discs in a line to flip them.</li>
                  <li>Finish the whole game with a big enough lead to reach the goal. Leaving early scores zero.</li>
                  <li>Corners are strong; squares next to corners are risky.</li>
                </>
              ) : (
                <>
                  <li>Reach the goal within {roundLabel}. Chain quick captures for combo multipliers.</li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Octopus</strong> (+{octopusPoints}) squirts ink when hit. Ink blocks your shots, so aim around it.
                  </li>
                  <li>
                    <strong className="text-[var(--status-danger-fg)]">Jellyfish</strong>: don&apos;t shoot! -{jellyPenalty} pts and your cannon jams {jellyJamSec}s.
                  </li>
                  <li>Final seconds are a frenzy: faster fish, more targets.</li>
                </>
              )}
            </ul>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Virtual coins have no monetary value.
            </p>
            {onStartSession && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={loading || startBlockedByBalance}
                  onClick={handlePlayClick}
                >
                  <Play className="h-4 w-4" />
                  {affordability?.isChecking
                    ? 'Checking balance…'
                    : loading
                      ? 'Starting…'
                      : 'Play'}
                </Button>
                <InstallAppButton size="md" variant="outline" label="Download Web App" />
              </div>
            )}
            {showIosA2hsHint && (
              <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                <span>Tip: Tap Share &rarr; Add to Home Screen for fullscreen play.</span>
                <button
                  type="button"
                  onClick={() => setIosHomeHintDismissed(true)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Dismiss hint"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className={isAnyFullscreen ? 'relative flex flex-1 min-h-0 flex-col touch-none overscroll-none' : 'relative touch-none overscroll-none'}>
            {needsLandscape && isPortraitMobile && !rotateOverlayDismissed && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] bg-[#03192b]/90 p-6 text-center text-white backdrop-blur-sm">
                <Smartphone className="h-10 w-10 rotate-90 text-sky-400" />
                <p className="text-base font-bold">Rotate your phone</p>
                <p className="max-w-xs text-xs text-slate-300">
                  Landscape orientation gives you the full arcade view.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRotateOverlayDismissed(true)}
                >
                  Continue anyway
                </Button>
              </div>
            )}
            {needsPortrait && isLandscapePhone && !rotateOverlayDismissed && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[#03192b]/90 p-4 text-center text-white backdrop-blur-sm">
                <Smartphone className="h-8 w-8 text-sky-400" />
                <p className="text-base font-bold">Rotate to portrait</p>
                <p className="max-w-xs text-xs text-slate-300">This game plays best with your phone held upright.</p>
                <Button type="button" size="sm" variant="outline" onClick={() => setRotateOverlayDismissed(true)}>
                  Continue anyway
                </Button>
              </div>
            )}
            <Suspense fallback={<LoadingState message="Loading lazy game module..." />}>
              <LazyGame
                seed={authorizedSession.initSeed}
                difficulty={canonicalDifficulty}
                configSnapshot={authorizedSession.configSnapshot}
                paused={paused}
                muted={muted}
                fullscreen={isAnyFullscreen}
                finishSignal={finishSignal}
                onComplete={(payload) => onSubmitCompletion?.(payload)}
              />
            </Suspense>
          </div>
        )}
      </div>

      {exitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="End round"
          className="absolute inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 text-center shadow-lg">
            <p className="text-sm font-semibold text-[var(--text-primary)]">End this round now?</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Your score so far is submitted and verified. If it is below the goal, the round counts as a
              loss.
            </p>
            <div className="flex items-center justify-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setExitConfirmOpen(false)}>
                Keep playing
              </Button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => {
                  setExitConfirmOpen(false);
                  setFinishSignal((n) => n + 1);
                }}
              >
                End round
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
