import { Suspense, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { LoadingState } from '@/components/ui/states';
import { getLazyGameComponent } from '@/games/registry/game-client-registry';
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
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [liveScore, setLiveScore] = useState(0);
  const [showInstructions, setShowInstructions] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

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

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      // Gracefully ignore browser fullscreen permission refusals
    }
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    onPauseChange?.(next);
  };

  return (
    <section
      ref={containerRef}
      aria-label="Free-play game launch container"
      className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)]"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Gamepad2 className="h-4 w-4 text-[var(--player-accent-electric)]" />
          <span className="font-semibold text-[var(--text-primary)]">{game.name}</span>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            cfg v{authorizedSession?.configVersion ?? game.configVersion}
          </span>
          {authorizedSession && !completionResult && (
            <Badge variant="success" className="font-mono">
              Score: {liveScore}
            </Badge>
          )}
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
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowInstructions((v) => !v)}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Instructions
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
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {fullscreen ? (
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
              onClick={() => setExitConfirmOpen(true)}
            >
              <X className="h-3.5 w-3.5" />
              Exit
            </Button>
          )}
        </div>
      </div>

      {showInstructions && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">Free-Play Instructions</p>
          <p className="mt-1">{game.instructions ?? game.instructionsNotice}</p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Session cap: {game.maxSessionDurationMinutes} minutes •{' '}
            {game.transparentMechanicsNotice}
          </p>
        </div>
      )}

      {/* Main Arena / Pre-Launch / Completion */}
      <div className="p-4 sm:p-6">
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
            {onRetry && (
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </Button>
            )}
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
                  ? 'Server-Verified Score'
                  : completionResult.result.validationStatus === 'FLAGGED'
                    ? 'Under Review (Flagged)'
                    : completionResult.result.validationStatus === 'CLIENT_REPORTED'
                      ? 'Bounded Arcade Result (Client-Reported)'
                      : 'Validation Rejected'}
              </Badge>
              {completionResult.isNewPersonalBest && (
                <Badge variant="warning">New Personal Best!</Badge>
              )}
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                Outcome: {completionResult.result.outcome}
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
              {completionResult.result.validationNotes && (
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                  {completionResult.result.validationNotes}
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
                  onClick={onPlayAgain}
                >
                  <Play className="h-3.5 w-3.5" />
                  {affordability?.isChecking ? 'Checking balance…' : 'Play Again'}
                </Button>
              )}
              <Button asChild variant="outline" size="sm">
                <Link to="/player/games">Return to Lobby</Link>
              </Button>
            </div>
          </div>
        ) : !authorizedSession ? (
          <div className="mx-auto flex min-h-[240px] max-w-md flex-col items-center justify-center gap-3 text-center">
            <Badge variant="success">Playable Engine v{game.engineVersion ?? '1.0.0'}</Badge>
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              Ready to Start Round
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
              <div className="flex flex-wrap items-center justify-center gap-2">
                {feeOptions.map((fee, idx) => {
                  const feeCheck = settlementOn
                    ? checkCoinAffordability({
                        wallet,
                        isLoading: balanceLoading,
                        requiredAmount: fee,
                        actionLabel: 'This round',
                      })
                    : null;
                  const feeDisabled = Boolean(feeCheck && (feeCheck.isChecking || !feeCheck.canProceed));
                  return (
                    <Button
                      key={fee}
                      type="button"
                      size="sm"
                      disabled={feeDisabled}
                      title={feeCheck?.message ?? undefined}
                      variant={safeIdx === idx ? 'primary' : 'outline'}
                      onClick={() => onSelectFeeOptionIndex?.(idx)}
                    >
                      {fee} Coins {!settlementOn ? '(Practice)' : feeCheck && !feeCheck.isChecking && !feeCheck.canProceed ? '(Insufficient)' : ''}
                    </Button>
                  );
                })}
              </div>
              <p className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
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
              {!settlementOn && (
                <p className="text-[11px] text-[var(--status-warning-fg)]">
                  Wallet settlement is gated OFF — starts a practice-only session with no coin movement.
                </p>
              )}
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Config v{game.configVersion}. Virtual coins have no monetary value.
            </p>
            {onStartSession && (
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={loading || startBlockedByBalance}
                onClick={onStartSession}
              >
                <Play className="h-4 w-4" />
                {affordability?.isChecking
                  ? 'Checking balance…'
                  : loading
                    ? 'Starting Session…'
                    : 'Start Authorized Session'}
              </Button>
            )}
          </div>
        ) : (
          <div className="relative">
            {paused && (
              <div className="mb-3 flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--status-warning)] bg-[var(--status-warning-bg)]/25 px-3 py-2 text-xs">
                <span className="font-medium text-[var(--text-primary)]">Session Paused</span>
                <Button type="button" size="sm" variant="primary" onClick={handleTogglePause}>
                  <Play className="h-3.5 w-3.5" />
                  Resume Game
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
                onScoreChange={setLiveScore}
                onComplete={(payload) => onSubmitCompletion?.(payload)}
              />
            </Suspense>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={exitConfirmOpen}
        onOpenChange={setExitConfirmOpen}
        title="Exit Active Game Session?"
        description="Exiting now marks the current server session as Abandoned without recording a win."
        confirmLabel="Abandon & Exit"
        variant="danger"
        onConfirm={() => {
          setPaused(false);
          setExitConfirmOpen(false);
          onAbandonSession?.();
        }}
      />
    </section>
  );
}
