import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, HelpCircle, Play, X } from 'lucide-react';
import type {
  FreePlayDifficulty,
  GameSessionCompletionResponseDto,
  PlayerGameCardDto,
} from '@caseno/shared';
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
import { cn } from '@/lib/utils';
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
    preloadGameModule(key);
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

  const handleStartRound = useCallback(async () => {
    if (startingRef.current) return;
    if (feeConfig.isCompetitive && !affordability.canProceed) return;

    startingRef.current = true;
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
      const [session] = await Promise.all([
        startMutation.mutateAsync({
          idOrSlug: game.id,
          input: {
            difficulty,
            entryFeeOptionIndex: feeConfig.isCompetitive ? selectedFeeIndex : undefined,
            idempotencyKey,
          },
        }),
        preloadPromise,
      ]);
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
      setLaunchError(friendlyLaunchError(err));
    } finally {
      startingRef.current = false;
    }
  }, [
    affordability.canProceed,
    detail?.engineKey,
    difficulty,
    feeConfig.isCompetitive,
    game.engineKey,
    game.id,
    game.slug,
    grossPayout,
    selectedFee,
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
        onCancel={() => {
          setLaunchError(null);
          setPhase('SELECTING');
        }}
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
          finalizing={phase === 'FINALIZING'}
          completionResult={completionResult}
          targetScore={authorizedSession?.targetScore ?? selectedTarget}
          entryFee={authorizedSession?.entryFee ?? selectedFee}
          isCompetitive={feeConfig.isCompetitive}
          personalBestScore={personalBestScore}
          updatedBalance={availableBalance}
          error={launchError}
          onPlayAgain={() => void handleStartRound()}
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        className={cn(
          'relative z-20 flex w-full max-w-md max-w-full flex-col overflow-hidden bg-[#0e1424] text-white shadow-[0_24px_80px_rgba(0,0,0,0.8)]',
          'max-h-[92dvh] rounded-t-3xl border-t border-white/15 sm:rounded-3xl sm:border',
          'transition-transform duration-200 ease-out',
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Banner artwork */}
        <div className="relative h-32 w-full shrink-0 overflow-hidden sm:h-40">
          <GameArt game={game} imgClassName="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e1424] via-[#0e1424]/40 to-transparent" />
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close launch overlay"
            data-testid="launch-close-btn"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/85 backdrop-blur-md transition hover:bg-black/75 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2.5 left-4 right-4">
            <h2 className="truncate text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {game.name}
            </h2>
          </div>
        </div>

        {/* Scrollable body for ultra-small screens, compact enough to fit without scrolling on standard mobile */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 pb-5 pt-2 sm:px-5">
          {/* Available balance */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <span className="text-xs font-medium text-white/65">Available Balance</span>
            <div className="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-amber-300">
              <GoldCoinIcon className="h-4 w-4" />
              <span>
                {walletQuery.isLoading ? '...' : `${availableBalance.toLocaleString()} Coins`}
              </span>
            </div>
          </div>

          {feeConfig.isCompetitive ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Choose Entry
                  </span>
                  {!affordability.canProceed && !walletQuery.isLoading && (
                    <span className="text-xs font-medium text-rose-400">
                      Insufficient balance
                    </span>
                  )}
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

              {/* Target & Payout summary */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-black/25 p-3 text-center">
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-white/50">
                    Target Score
                  </span>
                  <span
                    data-testid="launch-target-score"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-white"
                  >
                    {selectedTarget.toLocaleString()}
                  </span>
                </div>
                <div className="border-x border-white/10 px-1">
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-white/50">
                    Winning Payout
                  </span>
                  <span
                    data-testid="launch-winning-payout"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-amber-300"
                  >
                    {grossPayout} Coins
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-white/50">
                    Net Profit
                  </span>
                  <span
                    data-testid="launch-net-profit"
                    className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-emerald-400"
                  >
                    +{netProfit} Coins
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-center text-xs font-medium text-emerald-200">
              Practice Mode — Play free with no coin entry
            </div>
          )}

          {/* Compact How to Play */}
          {(detail?.instructions || game.description) && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setHowToOpen((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2 text-xs font-semibold text-white/75 hover:text-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                  How to Play
                </span>
                {howToOpen ? (
                  <ChevronUp className="h-4 w-4 text-white/50" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-white/50" />
                )}
              </button>
              {howToOpen && (
                <p className="border-t border-white/10 px-3.5 py-2.5 text-xs leading-relaxed text-white/70">
                  {detail?.instructions ?? game.description}
                </p>
              )}
            </div>
          )}

          {/* Primary Play Now CTA */}
          <Button
            type="button"
            size="lg"
            disabled={
              detailQuery.isLoading ||
              (feeConfig.isCompetitive && !affordability.canProceed)
            }
            onClick={() => void handleStartRound()}
            data-testid="launch-play-now-btn"
            className="w-full rounded-2xl bg-[var(--player-accent-electric)] py-6 text-base font-extrabold tracking-wide text-white shadow-[0_8px_30px_rgba(124,58,237,0.45)] transition hover:bg-[var(--player-accent-electric-hover)] disabled:opacity-50"
          >
            <Play className="mr-2 h-5 w-5 fill-current" />
            {feeConfig.isCompetitive
              ? `PLAY NOW • ${selectedFee} COINS`
              : 'PLAY FREE'}
          </Button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(selectView, document.body) : selectView;
}
