import { useEffect, useState } from 'react';
import { ArrowLeft, Gamepad2, Heart, Info, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { FreePlayDifficulty } from '@caseno/shared';
import { GameLaunchShell } from '@/components/player/GameLaunchShell';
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
  usePlayerGameDetailQuery,
  useTogglePlayerFavoriteMutation,
} from '@/hooks/usePlayer';
import { cn } from '@/lib/utils';
import { ApiClientError } from '@/services/api-client';

export function PlayerGameDetailPage() {
  const { id } = useParams<{ id: string }>();
  const detailQuery = usePlayerGameDetailQuery(id);
  const favMutation = useTogglePlayerFavoriteMutation();

  const [selectedDifficulty, setSelectedDifficulty] =
    useState<FreePlayDifficulty>('standard');

  useEffect(() => {
    const supported = detailQuery.data?.supportedDifficulties;
    if (supported && supported.length > 0 && !supported.includes(selectedDifficulty)) {
      setSelectedDifficulty(supported[0]!);
    }
  }, [detailQuery.data?.supportedDifficulties, selectedDifficulty]);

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
                ) : (
                  <Badge variant="neutral">Coming Soon (Phase 8)</Badge>
                )}
              </div>
              <CardTitle className="text-2xl">{game.name}</CardTitle>
              <CardDescription>
                {game.description ??
                  'Configured non-monetary free-play virtual experience.'}
              </CardDescription>
            </CardHeader>
          </Card>

          <GameLaunchShell
            game={game}
            selectedDifficulty={selectedDifficulty}
            authorizedSession={null}
          />
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Free-Play Difficulty Preview</CardTitle>
              <CardDescription>
                Select difficulty level reserved for Phase 8 session startup.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {game.supportedDifficulties.map((diff) => (
                  <Button
                    key={diff}
                    type="button"
                    size="sm"
                    variant={selectedDifficulty === diff ? 'primary' : 'outline'}
                    onClick={() => setSelectedDifficulty(diff)}
                    className="capitalize"
                  >
                    {diff}
                  </Button>
                ))}
              </div>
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
                    'Keyboard navigation, high-contrast status badges, and reduced-motion preferences are supported.'}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Max session length: {game.maxSessionDurationMinutes} minutes • Config v
                  {game.configVersion}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
