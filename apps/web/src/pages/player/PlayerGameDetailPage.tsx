import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gamepad2, Heart, Info, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type {
  FreePlayDifficulty,
  GameSessionCompletionResponseDto,
  GameSessionDto,
} from '@caseno/shared';
import {
  GameLaunchShell,
  type AuthorizedGameSessionBoundary,
} from '@/components/player/GameLaunchShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  useAbandonGameSessionMutation,
  useCompleteGameSessionMutation,
  usePauseGameSessionMutation,
  usePlayerGameDetailQuery,
  usePlayerGameStatsQuery,
  useResumeGameSessionMutation,
  useStartGameSessionMutation,
  useTogglePlayerFavoriteMutation,
} from '@/hooks/usePlayer';
import { cn } from '@/lib/utils';
import { usePlayerWalletOverviewQuery } from '@/hooks/useCoins';
import {
  checkCoinAffordability,
  isInsufficientBalanceError,
} from '@/lib/wallet-balance';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

function createSessionIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `gs-${crypto.randomUUID()}`;
  }
  return `gs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PlayerGameDetailPage() {
  const { id } = useParams<{ id: string }>();
  const pushToast = useAppStore((s) => s.pushToast);
  const detailQuery = usePlayerGameDetailQuery(id);
  const statsQuery = usePlayerGameStatsQuery();
  const walletQuery = usePlayerWalletOverviewQuery();
  const startingRef = useRef(false);
  const favMutation = useTogglePlayerFavoriteMutation();
  const startMutation = useStartGameSessionMutation();
  const pauseMutation = usePauseGameSessionMutation();
  const resumeMutation = useResumeGameSessionMutation();
  const abandonMutation = useAbandonGameSessionMutation();
  const completeMutation = useCompleteGameSessionMutation();

  const [selectedDifficulty, setSelectedDifficulty] =
    useState<FreePlayDifficulty>('medium');
  const [selectedFeeOptionIndex, setSelectedFeeOptionIndex] = useState<number>(2);
  const [activeSession, setActiveSession] = useState<GameSessionDto | null>(null);
  const [completionResult, setCompletionResult] =
    useState<GameSessionCompletionResponseDto | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    const supported = detailQuery.data?.supportedDifficulties;
    if (supported && supported.length > 0 && !supported.includes(selectedDifficulty)) {
      setSelectedDifficulty(supported[0]!);
    }
  }, [detailQuery.data?.supportedDifficulties, selectedDifficulty]);

  // Abandon active session cleanly on page unmount if still in progress
  useEffect(() => {
    return () => {
      if (activeSession && !completionResult) {
        // Leave cleanup lightweight; user explicitly confirms inside UI when exiting
      }
    };
  }, [activeSession, completionResult]);

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading game specifications..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Game Not Available"
        message={
          detailQuery.error instanceof ApiClientError
            ? detailQuery.error.message
            : 'Unable to load this game.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const game = detailQuery.data;
  const gameStats = statsQuery.data?.find((s) => s.gameId === game.id);
  const personalBestScore = gameStats
    ? Math.max(gameStats.bestVerifiedScore, gameStats.bestReportedScore)
    : undefined;

  const sessionBoundary: AuthorizedGameSessionBoundary | null = activeSession
    ? {
        sessionId: activeSession.id,
        referenceCode: activeSession.referenceCode,
        engineKey: activeSession.engineKey,
        configVersion: activeSession.configVersion,
        difficulty: activeSession.difficulty,
        initSeed: activeSession.initSeed,
        configSnapshot: activeSession.configSnapshot,
        expiresAt: activeSession.expiresAt,
      }
    : null;

  const handleStartSession = async () => {
    if (startingRef.current || startMutation.isPending) return;
    setSessionError(null);

    const cfg = (game.gameConfig ?? {}) as Record<string, unknown>;
    const settlementOn = cfg.walletSettlementEnabled === true && cfg.gameMode === 'COMPETITIVE';
    if (settlementOn) {
      const rawOpts = Array.isArray(cfg.entryFeeOptions)
        ? cfg.entryFeeOptions.filter((v): v is number => typeof v === 'number' && v > 0)
        : [];
      const feeOptions = rawOpts.length === 4 ? rawOpts : [10, 20, 50, 100];
      const safeIdx =
        selectedFeeOptionIndex >= 0 && selectedFeeOptionIndex < feeOptions.length
          ? selectedFeeOptionIndex
          : 2;
      const selectedFee = feeOptions[safeIdx] ?? 50;
      const check = checkCoinAffordability({
        wallet: walletQuery.data?.wallet ?? null,
        isLoading: walletQuery.isLoading,
        requiredAmount: selectedFee,
        actionLabel: 'This round',
      });
      if (!check.canProceed) {
        setSessionError(check.message);
        return;
      }
    }

    startingRef.current = true;
    setCompletionResult(null);
    try {
      const created = await startMutation.mutateAsync({
        idOrSlug: game.id,
        input: {
          entryFeeOptionIndex: selectedFeeOptionIndex,
          idempotencyKey: createSessionIdempotencyKey(),
        },
      });
      setActiveSession(created);
    } catch (err) {
      let msg =
        err instanceof ApiClientError ? err.message : 'Unable to start game session.';
      if (err instanceof ApiClientError && isInsufficientBalanceError(err)) {
        const refreshed = await walletQuery.refetch();
        const cfgObj = (game.gameConfig ?? {}) as Record<string, unknown>;
        const rawOpts = Array.isArray(cfgObj.entryFeeOptions)
          ? cfgObj.entryFeeOptions.filter((v): v is number => typeof v === 'number' && v > 0)
          : [];
        const feeOptions = rawOpts.length === 4 ? rawOpts : [10, 20, 50, 100];
        const safeIdx =
          selectedFeeOptionIndex >= 0 && selectedFeeOptionIndex < feeOptions.length
            ? selectedFeeOptionIndex
            : 2;
        const freshCheck = checkCoinAffordability({
          wallet: refreshed.data?.wallet ?? null,
          isLoading: false,
          requiredAmount: feeOptions[safeIdx] ?? 50,
          actionLabel: 'This round',
        });
        if (freshCheck.message) {
          msg = freshCheck.message;
        }
      }
      setSessionError(msg);
      pushToast({ title: 'Launch failed', description: msg, variant: 'danger' });
    } finally {
      startingRef.current = false;
    }
  };

  const handlePauseChange = async (paused: boolean) => {
    if (!activeSession) return;
    try {
      const updated = paused
        ? await pauseMutation.mutateAsync({ sessionId: activeSession.id })
        : await resumeMutation.mutateAsync({ sessionId: activeSession.id });
      setActiveSession(updated);
    } catch (err) {
      pushToast({
        title: 'Pause update warning',
        description: err instanceof ApiClientError ? err.message : 'Could not sync pause state.',
        variant: 'warning',
      });
    }
  };

  const handleAbandonSession = async () => {
    if (!activeSession) return;
    try {
      await abandonMutation.mutateAsync({
        sessionId: activeSession.id,
        reason: 'Player exited active session.',
      });
    } catch {
      // Clear local session shell gracefully
    } finally {
      setActiveSession(null);
      setCompletionResult(null);
    }
  };

  const handleSubmitCompletion = async (payload: Record<string, unknown>) => {
    if (!activeSession) return;
    setSessionError(null);
    try {
      const res = await completeMutation.mutateAsync({
        sessionId: activeSession.id,
        input: {
          configVersion: activeSession.configVersion,
          engineVersion: activeSession.engineVersion,
          payload,
        },
      });
      setCompletionResult(res);
      setActiveSession(res.session);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Could not validate game result.';
      setSessionError(msg);
      pushToast({ title: 'Result validation failed', description: msg, variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link to="/player/games">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Game Lobby
          </Link>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={favMutation.isPending}
          onClick={() =>
            void favMutation.mutate({
              gameId: game.id,
              nextFavorite: !game.isFavorite,
            })
          }
          aria-pressed={game.isFavorite}
        >
          <Heart
            className={cn(
              'h-3.5 w-3.5',
              game.isFavorite && 'fill-current text-[var(--status-danger)]',
            )}
          />
          {game.isFavorite ? 'Favorited' : 'Add to Favorites'}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {!activeSession && (
            <Card className="overflow-hidden">
              {game.thumbnailRef ? (
                <div className="aspect-[21/9] w-full overflow-hidden bg-[var(--player-surface-interactive)]">
                  <img
                    src={game.thumbnailRef}
                    alt={`${game.name} banner`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[21/7] items-center justify-center bg-[var(--player-surface-hero)]">
                  <Gamepad2 className="h-10 w-10 text-[var(--player-accent-electric)]" />
                </div>
              )}
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">
                    {game.categoryDetails?.name ?? game.categoryName ?? game.category}
                  </Badge>
                  {game.maintenanceMode ? (
                    <Badge variant="warning">Maintenance</Badge>
                  ) : game.isPlayable ? (
                    <Badge variant="success">Playable Now</Badge>
                  ) : (
                    <Badge variant="neutral">Not Playable</Badge>
                  )}
                </div>
                <CardTitle className="text-2xl">{game.name}</CardTitle>
                <CardDescription>
                  {game.description ??
                    'Configured non-monetary free-play virtual experience.'}
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          <GameLaunchShell
            game={game}
            selectedDifficulty={selectedDifficulty}
            selectedFeeOptionIndex={selectedFeeOptionIndex}
            onSelectFeeOptionIndex={setSelectedFeeOptionIndex}
            authorizedSession={sessionBoundary}
            completionResult={completionResult}
            personalBestScore={personalBestScore}
            wallet={walletQuery.data?.wallet ?? null}
            balanceLoading={walletQuery.isLoading}
            loading={startMutation.isPending}
            submittingResult={completeMutation.isPending}
            error={sessionError}
            onStartSession={() => void handleStartSession()}
            onPauseChange={(paused) => void handlePauseChange(paused)}
            onSubmitCompletion={(payload) => void handleSubmitCompletion(payload)}
            onAbandonSession={() => void handleAbandonSession()}
            onPlayAgain={() => void handleStartSession()}
            onRetry={() => {
              setSessionError(null);
              void handleStartSession();
            }}
          />
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Game Rules & Fairness</CardTitle>
              <CardDescription>
                Server-verified gameplay with progressive challenge after wins.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-success)]" />
                {game.transparentMechanicsNotice}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Rules & Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <p>{game.instructions ?? game.instructionsNotice}</p>
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-3">
                <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Info className="h-3.5 w-3.5" />
                  Accessibility & Session Policy
                </p>
                <p className="mt-1">
                  {game.accessibilityInfo ??
                    'Keyboard navigation, touch controls, high-contrast badges, and reduced-motion preferences are supported.'}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Max session length: {game.maxSessionDurationMinutes} minutes • Config v
                  {game.configVersion} • Engine v{game.engineVersion ?? '1.0.0'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
