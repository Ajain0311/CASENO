import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, HelpCircle, Play, X } from 'lucide-react';
import type {
  FreePlayDifficulty,
  GameSessionCompletionResponseDto,
  PlayerGameCardDto,
} from '@caseno/shared';
import { getRegisteredGameEngine } from '@caseno/shared/gaming';
import { normalizeDifficultyLabel } from '@caseno/shared/gaming/types';
import { GameArt } from '@/components/player/lobby/GameArt';
import { Button } from '@/components/ui/button';
import {
  useAbandonGameSessionMutation,
  useCompleteGameSessionMutation,
  usePauseGameSessionMutation,
  usePlayerGameDetailQuery,
  usePlayerGameStatsQuery,
  useResumeGameSessionMutation,
  useStartGameSessionMutation,
} from '@/hooks/usePlayer';
import { usePlayerWalletOverviewQuery } from '@/hooks/useCoins';
import { preloadGameModule } from '@/games/registry/game-client-registry';
import { playSound } from '@/games/audio/SoundLibrary';
import { checkCoinAffordability, resolveAvailableBalance } from '@/lib/wallet-balance';
import { useBalanceVisibility } from '@/lib/balance-visibility';
import { CoinSelector, GoldCoinIcon } from './CoinSelector';
import { GameLoadingScreen } from './GameLoadingScreen';

const GamePlayContainer = lazy(() =>
  import('./GamePlayContainer').then((m) => ({ default: m.GamePlayContainer })),
);
const GameResultOverlay = lazy(() =>
  import('./GameResultOverlay').then((m) => ({ default: m.GameResultOverlay })),
);
import {
  computeTierPayout,
  createSessionIdempotencyKey,
  friendlyLaunchError,
  resolveGameFeeConfig,
  type AuthorizedGameSessionBoundary,
  type LaunchPhase,
} from './launch-types';

interface GameLaunchOverlayProps {
  game: PlayerGameCardDto;
  onClose: () => void;
}

export function GameLaunchOverlay({ game, onClose }: GameLaunchOverlayProps) {
  const detailQuery = usePlayerGameDetailQuery(game.id);
  const walletQuery = usePlayerWalletOverviewQuery();
  const statsQuery = usePlayerGameStatsQuery();

  const startMutation = useStartGameSessionMutation();
  const pauseMutation = usePauseGameSessionMutation();
  const resumeMutation = useResumeGameSessionMutation();
  const abandonMutation = useAbandonGameSessionMutation();
  const completeMutation = useCompleteGameSessionMutation();

  const detail = detailQuery.data;
  const effectiveGameConfig = (detail?.gameConfig ?? null) as Record<string, unknown> | null;
  const feeConfig = useMemo(
    () => resolveGameFeeConfig(effectiveGameConfig),
    [effectiveGameConfig],
  );

  const [phase, setPhase] = useState<LaunchPhase>('SELECTING');
  const [selectedFeeIndex, setSelectedFeeIndex] = useState<number>(feeConfig.defaultFeeIndex);
  const [howToOpen, setHowToOpen] = useState(false);
  const [authorizedSession, setAuthorizedSession] = useState<AuthorizedGameSessionBoundary | null>(null);
  const [completionResult, setCompletionResult] = useState<GameSessionCompletionResponseDto | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<Record<string, unknown> | null>(null);

  const [balanceHidden] = useBalanceVisibility();
  const closeButton = useRef<HTMLButtonElement>(null);
  const ownsFullscreen = useRef(false);
  const startingRef = useRef(false);
  const completingRef = useRef(false);
  const abandoningRef = useRef(false);
  const pendingStartKeyRef = useRef<{ key: string; signature: string } | null>(null);
  const phaseRef = useRef(phase);
  const launchHistoryPushedRef = useRef(false);
  const closedByPopRef = useRef(false);
  phaseRef.current = phase;

  const handleRequestClose = useCallback(() => {
    const cur = window.history.state as Record<string, unknown> | null;
    if (!closedByPopRef.current && cur?.casenoLaunch) {
      window.history.back();
      return;
    }
    onClose();
  }, [onClose]);

  // Request fullscreen while the Play gesture is still active. Portals survive phase changes.
  const leaveFullscreen = useCallback(() => {
    if (!ownsFullscreen.current) return;
    ownsFullscreen.current = false;
    if (document.fullscreenElement === document.documentElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);
  useEffect(() => leaveFullscreen, [leaveFullscreen]);
  useEffect(() => {
    if (phase !== 'SELECTING') return;
    leaveFullscreen();
    const previous = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, [phase, leaveFullscreen]);

  // Lock background document scroll while launch overlay is open
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const prevScrollY = window.scrollY;
    document.documentElement.classList.add('caseno-overlay-lock');
    document.body.classList.add('caseno-overlay-lock');
    return () => {
      document.documentElement.classList.remove('caseno-overlay-lock');
      document.body.classList.remove('caseno-overlay-lock');
      requestAnimationFrame(() => window.scrollTo(0, prevScrollY));
    };
  }, []);

  // Push a single launch history guard so Android Back closes the popup / result cleanly
  useEffect(() => {
    const state = window.history.state as Record<string, unknown> | null;
    if (!state?.casenoLaunch && !launchHistoryPushedRef.current) {
      window.history.pushState({ ...(state ?? {}), casenoLaunch: game.id }, '');
      launchHistoryPushedRef.current = true;
    }
    const onPop = () => {
      if (phaseRef.current === 'AUTHORIZING_AND_LOADING' && startingRef.current) {
        window.history.pushState({ ...(window.history.state ?? {}), casenoLaunch: game.id }, '');
        return;
      }
      if (phaseRef.current !== 'PLAYING') {
        closedByPopRef.current = true;
        onClose();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, [game.id, onClose]);

  // Preload the game's JS module as soon as the launch overlay opens
  useEffect(() => {
    playSound('ui.modalOpen');
    const key = detail?.engineKey ?? game.engineKey ?? game.slug;
    void preloadGameModule(key)?.catch(() => {});
  }, [detail?.engineKey, game.engineKey, game.slug]);

  // Sync default fee index when detail config loads
  useEffect(() => {
    setSelectedFeeIndex(feeConfig.defaultFeeIndex);
  }, [feeConfig.defaultFeeIndex]);

  const wallet = walletQuery.data?.wallet ?? null;
  const availableBalance = resolveAvailableBalance(wallet) ?? 0;
  const selectedFee = feeConfig.feeOptions[selectedFeeIndex] ?? feeConfig.feeOptions[0] ?? 0;
  const selectedTarget = feeConfig.targetScores[selectedFeeIndex] ?? feeConfig.targetScores[0] ?? 0;
  const { grossPayout, netProfit } = computeTierPayout(
    selectedFee,
    feeConfig.winMultiplier,
    feeConfig.maxPayoutPerSession,
  );

  const affordability = checkCoinAffordability({
    wallet,
    isLoading: walletQuery.isLoading,
    requiredAmount: feeConfig.isCompetitive ? selectedFee : 0,
  });

  const gameStats = statsQuery.data?.find((s) => s.gameId === game.id);
  const personalBestScore = gameStats
    ? Math.max(gameStats.bestVerifiedScore, gameStats.bestReportedScore)
    : undefined;

  const difficulty: FreePlayDifficulty =
    detail?.supportedDifficulties?.[0] === 'medium' || !detail?.supportedDifficulties?.length
      ? 'medium'
      : detail.supportedDifficulties[0]!;

  const roundDurationSeconds = useMemo(() => {
    const rawDuration = effectiveGameConfig?.sessionDurationSeconds;
    if (typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0) {
      return Math.round(rawDuration);
    }
    const key = detail?.engineKey ?? game.engineKey ?? game.slug;
    const sanitized = getRegisteredGameEngine(key)?.sanitizeConfig(
      effectiveGameConfig,
      normalizeDifficultyLabel(difficulty),
    );
    const fallback = sanitized?.sessionDurationSeconds;
    return typeof fallback === 'number' && Number.isFinite(fallback) && fallback > 0
      ? Math.round(fallback)
      : null;
  }, [detail?.engineKey, difficulty, effectiveGameConfig, game.engineKey, game.slug]);

  const handleStartRound = useCallback(async () => {
    if (startingRef.current || !detail) return;
    if (feeConfig.isCompetitive && !affordability.canProceed) return;

    startingRef.current = true;
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      ownsFullscreen.current = true;
      void root.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        if (!ownsFullscreen.current && document.fullscreenElement === root) {
          void document.exitFullscreen().catch(() => {});
        }
      }).catch(() => { ownsFullscreen.current = false; });
    }
    setLaunchError(null);
    setCompletionResult(null);
    setLastPayload(null);
    setPhase('AUTHORIZING_AND_LOADING');

    const engineKey = detail?.engineKey ?? game.engineKey ?? game.slug;
    const preloadPromise = preloadGameModule(engineKey) ?? Promise.resolve();
    const signature = `${game.id}:${difficulty}:${feeConfig.isCompetitive ? selectedFeeIndex : 'free'}`;
    if (!pendingStartKeyRef.current || pendingStartKeyRef.current.signature !== signature) {
      pendingStartKeyRef.current = { key: createSessionIdempotencyKey(), signature };
    }
    const idempotencyKey = pendingStartKeyRef.current.key;

    try {
      // An unavailable game chunk must never start a paid session.
      await Promise.all([preloadPromise, import('./GamePlayContainer')]);
      const session = await startMutation.mutateAsync({
        idOrSlug: game.id,
        input: {
          difficulty,
          entryFeeOptionIndex: feeConfig.isCompetitive ? selectedFeeIndex : undefined,
          idempotencyKey,
        },
      });
      pendingStartKeyRef.current = null;
      void walletQuery.refetch();

      setAuthorizedSession({
        sessionId: session.id,
        referenceCode: session.referenceCode,
        engineKey: session.engineKey,
        configVersion: session.configVersion,
        difficulty: session.difficulty,
        initSeed: session.initSeed,
        configSnapshot: session.configSnapshot,
        expiresAt: session.expiresAt,
        entryFee: session.entryFee ?? (feeConfig.isCompetitive ? selectedFee : 0),
        targetScore: session.targetScore ?? selectedTarget,
        potentialPayout: grossPayout,
      });
      playSound('ui.gameStart');
      setPhase('PLAYING');
    } catch (err) {
      leaveFullscreen();
      setLaunchError(friendlyLaunchError(err));
    } finally {
      startingRef.current = false;
    }
  }, [
    leaveFullscreen,
    affordability.canProceed,
    detail?.engineKey,
    difficulty,
    feeConfig.isCompetitive,
    game.engineKey,
    game.id,
    game.slug,
    grossPayout,
    selectedFee,
    selectedFeeIndex,
    selectedTarget,
    startMutation,
  ]);

  const handleSubmitCompletion = useCallback(
    async (payload: Record<string, unknown>) => {
      if (!authorizedSession || completingRef.current) return;
      completingRef.current = true;
      setLastPayload(payload);
      setLaunchError(null);
      setPhase('FINALIZING');

      try {
        const result = await completeMutation.mutateAsync({
          sessionId: authorizedSession.sessionId,
          input: {
            configVersion: authorizedSession.configVersion,
            engineVersion: detail?.engineVersion ?? '1.0.0',
            payload,
          },
        });
        setCompletionResult(result);
        setPhase('RESULT');
        void walletQuery.refetch();
      } catch (err) {
        // Bounded retry on transient network interruption
        let recovered = false;
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          await new Promise((r) => setTimeout(r, 300 * attempt));
          try {
            const result = await completeMutation.mutateAsync({
              sessionId: authorizedSession.sessionId,
              input: {
                configVersion: authorizedSession.configVersion,
                engineVersion: detail?.engineVersion ?? '1.0.0',
                payload,
              },
            });
            setCompletionResult(result);
            setPhase('RESULT');
            void walletQuery.refetch();
            recovered = true;
            break;
          } catch {
            // Continue retry
          }
        }
        if (!recovered) {
          setLaunchError(friendlyLaunchError(err));
          setPhase('RESULT');
        }
      } finally {
        completingRef.current = false;
      }
    },
    [authorizedSession, completeMutation, walletQuery],
  );

  const handleRetrySubmit = useCallback(() => {
    if (lastPayload) {
      void handleSubmitCompletion(lastPayload);
    }
  }, [handleSubmitCompletion, lastPayload]);

  const handleExitGameplay = useCallback(() => {
    if (authorizedSession && !completionResult && !completingRef.current && !abandoningRef.current) {
      abandoningRef.current = true;
      void abandonMutation
        .mutateAsync({ sessionId: authorizedSession.sessionId })
        .finally(() => {
          abandoningRef.current = false;
          void walletQuery.refetch();
        })
        .catch(() => {});
    }
    setAuthorizedSession(null);
    setCompletionResult(null);
    phaseRef.current = 'SELECTING';
    setPhase('SELECTING');
    handleRequestClose();
  }, [abandonMutation, authorizedSession, completionResult, handleRequestClose, walletQuery]);

  const handlePauseChange = useCallback(
    (nextPaused: boolean) => {
      if (!authorizedSession) return;
      if (nextPaused) {
        void pauseMutation.mutateAsync({ sessionId: authorizedSession.sessionId }).catch(() => {});
      } else {
        void resumeMutation.mutateAsync({ sessionId: authorizedSession.sessionId }).catch(() => {});
      }
    },
    [authorizedSession, pauseMutation, resumeMutation],
  );

  if (phase === 'AUTHORIZING_AND_LOADING') {
    const loadingView = (
      <GameLoadingScreen
        game={game}
        error={launchError}
        onRetry={() => void handleStartRound()}
        onCancel={launchError ? () => {
          setLaunchError(null);
          setPhase('SELECTING');
        } : undefined}
      />
    );
    return typeof document !== 'undefined' ? createPortal(loadingView, document.body) : loadingView;
  }

  if (phase === 'PLAYING' && authorizedSession) {
    const playingView = (
      <Suspense fallback={<GameLoadingScreen game={game} />}>
        <GamePlayContainer
          gameName={game.name}
          authorizedSession={authorizedSession}
          onPauseChange={handlePauseChange}
          onSubmitCompletion={(p) => void handleSubmitCompletion(p)}
          onExit={handleExitGameplay}
        />
      </Suspense>
    );
    return typeof document !== 'undefined' ? createPortal(playingView, document.body) : playingView;
  }

  if (phase === 'FINALIZING' || phase === 'RESULT') {
    const resultView = (
      <Suspense fallback={null}>
        <GameResultOverlay
          gameName={game.name}
          engineKey={authorizedSession?.engineKey ?? detail?.engineKey ?? game.engineKey ?? game.slug}
          finalizing={phase === 'FINALIZING'}
          completionResult={completionResult}
          targetScore={authorizedSession?.targetScore ?? selectedTarget}
          entryFee={authorizedSession?.entryFee ?? selectedFee}
          isCompetitive={Boolean(authorizedSession?.entryFee)}
          personalBestScore={personalBestScore}
          updatedBalance={balanceHidden || walletQuery.isFetching ? null : availableBalance}
          error={launchError}
          onPlayAgain={() => {
            if (feeConfig.isCompetitive && !affordability.canProceed) setPhase('SELECTING');
            else void handleStartRound();
          }}
          onChangeCoins={() => {
            setCompletionResult(null);
            setAuthorizedSession(null);
            setPhase('SELECTING');
          }}
          onBackToLobby={handleRequestClose}
          onRetrySubmit={handleRetrySubmit}
        />
      </Suspense>
    );
    return typeof document !== 'undefined' ? createPortal(resultView, document.body) : resultView;
  }

  const retry = detailQuery.isError || (feeConfig.isCompetitive && walletQuery.isError);
  const loading = !detail || (feeConfig.isCompetitive && affordability.isChecking);
  const blocked = feeConfig.isCompetitive && !affordability.canProceed;
  const balanceHint = availableBalance < Math.min(...feeConfig.feeOptions)
    ? 'You need more coins to enter.'
    : 'Select a lower entry to play.';
  // SELECTING phase: Mobile bottom sheet / Desktop centered modal
  const selectView = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Launch ${game.name}`}
      data-testid="game-launch-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleRequestClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') handleRequestClose();
        if (event.key !== 'Tab') return;
        const items = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && event.target === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && event.target === last) { event.preventDefault(); first?.focus(); }
      }}
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#030612]/60 backdrop-blur-sm sm:items-center sm:p-2"
    >
      <div className="flex max-h-[min(96dvh,700px)] w-full max-w-[460px] flex-col overflow-hidden rounded-t-[26px] border border-white/15 bg-[#101425] text-white shadow-2xl sm:rounded-[26px]">
        <header className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-indigo-500/20 to-transparent px-4 py-3 [@media(max-height:440px)]:py-1">
          <div className="relative h-14 w-[88px] shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15 [@media(max-height:440px)]:h-10 [@media(max-height:440px)]:w-16">
            <GameArt game={game} priority />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-200">{game.categoryName || game.category}</div>
            <h2 className="truncate text-xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>{game.name}</h2>
          </div>
          <button type="button" ref={closeButton} onClick={handleRequestClose} aria-label="Close launch"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 [@media(max-height:440px)]:space-y-1.5 [@media(max-height:440px)]:py-1">
          {retry ? <p role="alert" className="text-sm text-amber-200">Couldn’t load round details. Check your connection.</p>
            : !detail ? <div role="status" className="h-28 animate-pulse rounded-xl bg-white/5 p-4">Loading round…</div>
            : feeConfig.isCompetitive ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">Entry coins</span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                    Available <GoldCoinIcon className="h-4 w-4" />
                    <strong className="tabular-nums text-amber-200">
                      {balanceHidden ? '••••••' : walletQuery.isLoading ? '…' : availableBalance.toLocaleString()}
                    </strong>
                  </span>
                </div>
                <CoinSelector
                  feeOptions={feeConfig.feeOptions}
                  selectedIndex={selectedFeeIndex}
                  onSelect={(idx) => {
                    playSound('ui.coinTier');
                    setSelectedFeeIndex(idx);
                  }}
                  wallet={wallet}
                  balanceLoading={walletQuery.isLoading}
                />
              </div>

              {/* Target, Round Length & Payout summary */}
              <div className="grid grid-cols-4 rounded-xl bg-[#080d1c] py-2.5 text-center">
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-300">
                    Target
                  </span>
                  <span
                    data-testid="launch-target-score"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-white"
                  >
                    {selectedTarget.toLocaleString()}
                  </span>
                </div>
                <div className="border-l border-white/10 px-1">
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-300">
                    Round
                  </span>
                  <span
                    data-testid="launch-round-duration"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-cyan-200"
                  >
                    {roundDurationSeconds ? `${roundDurationSeconds}s` : '—'}
                  </span>
                </div>
                <div className="border-x border-white/10 px-1">
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-300">
                    Max payout
                  </span>
                  <span
                    data-testid="launch-winning-payout"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-amber-300"
                  >
                    {grossPayout}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-300">
                    Max gain
                  </span>
                  <span
                    data-testid="launch-net-profit"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-emerald-400"
                  >
                    +{netProfit}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-center text-xs font-medium text-emerald-200">
              Practice Mode — Play free with no coin entry
              {roundDurationSeconds ? (
                <span data-testid="launch-round-duration" className="ml-1.5 font-mono font-bold text-white">
                  · {roundDurationSeconds}s round
                </span>
              ) : null}
            </div>
          )}

          {/* Compact How to Play */}
          {(detail?.instructions || game.description) && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02]">
              <button
                type="button"
                aria-expanded={howToOpen}
                onClick={() => setHowToOpen((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2 text-xs font-semibold text-white/75 hover:text-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                  How to Play
                </span>
                {howToOpen ? (
                  <ChevronUp className="h-4 w-4 text-slate-300" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-300" />
                )}
              </button>
              {howToOpen && (
                <p className="border-t border-white/10 px-3.5 py-2.5 text-xs leading-relaxed text-white/70">
                  {detail?.instructions ?? game.description}
                </p>
              )}
            </div>
          )}

        </div>
        <footer className="shrink-0 border-t border-white/10 bg-[#12172b] px-4 pt-2" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          {detail && feeConfig.isCompetitive && !retry && (
            <p aria-live="polite" className="mb-2 text-center text-xs text-slate-300">
              {blocked && !loading ? balanceHint : 'Leaving or timing out costs your entry.'}
            </p>
          )}
          <Button
            type="button" disabled={!retry && (loading || blocked)}
            onClick={() => {
              if (retry) { void detailQuery.refetch(); void walletQuery.refetch(); return; }
              void handleStartRound();
            }}
            data-testid="launch-play-now-btn"
            className="h-14 w-full rounded-2xl bg-gradient-to-r from-[#80ffe1] to-[#61dcff] text-lg font-extrabold text-[#041621] shadow-[0_5px_24px_#34dfce26] transition hover:brightness-110 active:scale-[.98] disabled:opacity-55 [@media(max-height:440px)]:h-12"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden />
            {retry ? 'Try again' : loading ? 'Getting ready…' : blocked ? 'Not enough coins' : feeConfig.isCompetitive ? 'Play now' : 'Play free'}
            {feeConfig.isCompetitive && !retry && !loading && !blocked && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-black/10 px-2.5 py-1 text-sm font-bold">
                <GoldCoinIcon className="h-4 w-4" /> {selectedFee} coins
              </span>
            )}
          </Button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(selectView, document.body) : selectView;
}
