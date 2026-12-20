import { useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, Clock, Coins, Flame, Lightbulb, RotateCcw, Sparkles, Trophy, XCircle } from 'lucide-react';
import type { GameSessionCompletionResponseDto } from '@caseno/shared';
import { Button } from '@/components/ui/button';
import { playSound } from '@/games/audio/SoundLibrary';
import { hapticEngine } from '@/games/haptics/HapticEngine';
import { getLastRoundInsight } from '@/games/star-kit/round-insights';
import { GoldCoinIcon } from './CoinSelector';

interface GameResultOverlayProps {
  gameName: string;
  engineKey?: string;
  finalizing: boolean;
  completionResult: GameSessionCompletionResponseDto | null;
  targetScore: number;
  entryFee: number;
  isCompetitive: boolean;
  personalBestScore?: number;
  updatedBalance?: number | null;
  error?: string | null;
  onPlayAgain: () => void;
  onChangeCoins: () => void;
  onBackToLobby: () => void;
  onRetrySubmit?: () => void;
}

function useAnimatedCounter(target: number, durationMs = 650): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (target <= 0) {
      setValue(0);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setValue(target);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}

export function GameResultOverlay({
  gameName,
  engineKey,
  finalizing,
  completionResult,
  targetScore,
  entryFee,
  isCompetitive,
  personalBestScore,
  updatedBalance,
  error,
  onPlayAgain,
  onChangeCoins,
  onBackToLobby,
  onRetrySubmit,
}: GameResultOverlayProps) {
  const score = completionResult?.session.validatedScore ?? 0;
  const animatedScore = useAnimatedCounter(score);

  const settlementStatus = completionResult?.session.settlementStatus ?? null;
  const isWin = settlementStatus === 'SETTLED_WIN';
  const isConfirmedLoss = settlementStatus === 'SETTLED_LOSS';
  const isRefunded = settlementStatus === 'REFUNDED';
  const isPendingSettlement = settlementStatus === 'PENDING' || settlementStatus === 'RESERVED';
  const isRejected = completionResult?.session.validationStatus === 'REJECTED';
  const isPracticeWin =
    !isCompetitive &&
    !isRejected &&
    (isWin || score >= targetScore);
  const payout = completionResult?.session.payoutAmount ?? 0;
  const sessionId = completionResult?.session.id ?? null;
  const playedResultKeyRef = useRef<string | null>(null);
  const insight = getLastRoundInsight(engineKey);
  const targetProgress = targetScore > 0 ? Math.min(100, Math.round((score / targetScore) * 100)) : 100;

  useEffect(() => {
    if (finalizing || !sessionId || !completionResult || isPendingSettlement) return;
    const key = `${sessionId}:${settlementStatus}:${payout}:${isCompetitive ? 'C' : 'P'}`;
    if (playedResultKeyRef.current === key) return;
    playedResultKeyRef.current = key;

    if (isWin || isPracticeWin) {
      playSound('result.victory');
      if (isCompetitive && isWin) {
        hapticEngine.trigger('game.victory');
      }
      if (isCompetitive && isWin && payout > 0) {
        const t = window.setTimeout(() => {
          playSound('result.coinReward');
          hapticEngine.trigger('game.reward');
        }, 280);
        return () => window.clearTimeout(t);
      }
      return;
    }
    if (isRefunded) {
      playSound('result.neutral');
      return;
    }
    playSound('result.unsuccessful');
  }, [
    finalizing,
    sessionId,
    completionResult,
    settlementStatus,
    isPendingSettlement,
    isWin,
    isPracticeWin,
    isCompetitive,
    isRefunded,
    payout,
  ]);

  if (finalizing) {
    return (
      <div
        data-testid="game-result-finalizing"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b14]/95 px-6 text-center text-white backdrop-blur-md"
        style={{ height: '100dvh' }}
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-violet-400/30 bg-violet-500/15">
          <Sparkles className="h-7 w-7 text-violet-300 motion-safe:animate-pulse" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold tracking-tight">Finalizing round</h2>
        <p className="mt-1.5 text-sm text-white/65">Confirming your score...</p>
      </div>
    );
  }

  if (error && !completionResult) {
    return (
      <div
        data-testid="game-result-error"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b14]/95 px-6 text-center text-white backdrop-blur-md"
        style={{ height: '100dvh' }}
      >
        <div className="w-full max-w-sm rounded-2xl border border-rose-500/30 bg-[#0f1626] p-6 shadow-2xl">
          <XCircle className="mx-auto mb-3 h-10 w-10 text-rose-400" aria-hidden="true" />
          <h2 className="text-lg font-bold">Could not confirm round</h2>
          <p className="mt-1.5 text-sm text-white/70">{error}</p>
          <div className="mt-5 flex flex-col gap-2">
            {onRetrySubmit && (
              <Button type="button" onClick={onRetrySubmit} className="w-full">
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Retry Confirmation
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onBackToLobby} className="w-full">
              Back to Lobby
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!completionResult) return null;

  const netChange = isWin
    ? payout - entryFee
    : isConfirmedLoss
      ? -entryFee
      : 0;

  return (
    <div
      data-testid="game-result-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b14]/95 px-4 py-2 text-white backdrop-blur-md"
      style={{ height: '100dvh' }}
    >
      <div className="relative max-h-full w-full max-w-md overflow-x-hidden overflow-y-auto rounded-3xl border border-white/10 bg-gradient-to-b from-[#131b2e] to-[#0b101d] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        {/* Subtle top accent glow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-24 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full blur-3xl ${
            isWin ? 'bg-emerald-500/25' : isRefunded ? 'bg-amber-500/20' : 'bg-violet-500/15'
          }`}
        />

        <div className="relative flex flex-col items-center text-center">
          <div
            className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border ${
              isWin
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : isRefunded || isRejected
                  ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                  : 'border-white/15 bg-white/5 text-white/80'
            }`}
          >
            {isWin ? (
              <Trophy className="h-7 w-7" aria-hidden="true" />
            ) : isPendingSettlement ? (
              <Clock className="h-7 w-7 text-cyan-300" aria-hidden="true" />
            ) : (
              <Award className="h-7 w-7" aria-hidden="true" />
            )}
          </div>

          <p className="text-xs font-semibold uppercase tracking-widest text-white/55">
            {gameName}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {isPendingSettlement
              ? settlementStatus === 'RESERVED'
                ? 'Entry Reserved'
                : 'Settlement Pending'
              : isRefunded
                ? 'Round Refunded'
                : isRejected
                  ? 'Round Invalidated'
                  : isWin
                    ? 'Victory!'
                    : isConfirmedLoss && isCompetitive
                      ? 'Game Over'
                      : 'Round Complete'}
          </h2>

          {/* Score display */}
          <div className="mt-5 w-full rounded-2xl border border-white/10 bg-black/25 p-4">
            <span className="text-xs font-medium uppercase tracking-wider text-white/55">
              Final Score
            </span>
            <p className="mt-0.5 font-mono text-4xl font-black tabular-nums tracking-tight text-white">
              {animatedScore.toLocaleString()}
            </p>
            {targetScore > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-white/80">
                  <span className="inline-flex items-center gap-1">
                    {(isWin || isPracticeWin) && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />}
                    Target: {targetScore.toLocaleString()}
                  </span>
                  <span className="font-mono text-white/65">{targetProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-[width] duration-500 ${
                      score >= targetScore ? 'bg-emerald-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${targetProgress}%` }}
                  />
                </div>
              </div>
            )}
            {!isCompetitive && personalBestScore !== undefined && (
              <p className="mt-2 text-xs text-white/65">
                Personal Best: {Math.max(personalBestScore, score).toLocaleString()}
              </p>
            )}
          </div>

          {/* Round breakdown & coaching tip */}
          {insight && (
            <div className="mt-3 w-full space-y-2 text-left">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-white/55">
                    Best Streak
                  </span>
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-sm font-bold text-amber-300">
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    x{insight.bestCombo}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-white/55">
                    {insight.statLabel}
                  </span>
                  <p className="mt-0.5 truncate font-mono text-sm font-bold text-cyan-200">
                    {insight.statValue}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/75">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{insight.tip}</span>
              </div>
            </div>
          )}

          {/* Competitive wallet summary: only show confirmed settlement or explicit refund */}
          {isCompetitive && (isWin || isConfirmedLoss) && (
            <div className="mt-3 grid w-full grid-cols-2 gap-2.5 text-left">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <span className="text-[11px] font-medium text-white/55">
                  {isWin ? 'Confirmed Payout' : 'Entry Fee'}
                </span>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold tabular-nums">
                  <GoldCoinIcon className="h-4 w-4" />
                  <span className={isWin ? 'text-emerald-300' : 'text-white/90'}>
                    {isWin ? `+${payout}` : `-${entryFee}`}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <span className="text-[11px] font-medium text-white/55">
                  {isWin ? 'Net Change' : 'Updated Balance'}
                </span>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold tabular-nums">
                  <Coins className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span className={isWin ? 'text-emerald-300' : 'text-white/90'}>
                    {isWin
                      ? `${netChange >= 0 ? '+' : ''}${netChange}`
                      : updatedBalance !== null && updatedBalance !== undefined
                        ? updatedBalance.toLocaleString()
                        : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {isCompetitive && isWin && updatedBalance !== null && updatedBalance !== undefined && (
            <p className="mt-2.5 text-xs text-white/65">
              Available Balance: <span className="font-mono font-semibold text-amber-300">{updatedBalance.toLocaleString()} Coins</span>
            </p>
          )}

          {/* Actions */}
          <div className="mt-6 flex w-full flex-col gap-2.5">
            <Button
              type="button"
              size="lg"
              onClick={onPlayAgain}
              data-testid="result-play-again"
              className="h-14 w-full rounded-2xl bg-gradient-to-r from-[#80ffe1] to-[#61dcff] text-base font-bold text-[#041621] hover:brightness-110"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              {isCompetitive ? `Play again · ${entryFee} coins` : 'Play again'}
            </Button>

            <div className="grid grid-cols-2 gap-2.5">
              {isCompetitive && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onChangeCoins}
                  data-testid="result-change-coins"
                  className="w-full border-white/15 bg-white/5 text-white hover:bg-white/10"
                >
                  Change Coins
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                onClick={onBackToLobby}
                data-testid="result-back-lobby"
                className={`w-full text-white/75 hover:bg-white/10 hover:text-white ${
                  !isCompetitive ? 'col-span-2' : ''
                }`}
              >
                Back to Lobby
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
