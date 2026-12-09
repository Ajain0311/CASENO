import {
  ArrowRight,
  Clock,
  Coins,
  Gamepad2,
  Heart,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import { GameCard } from '@/components/player/GameCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/states';
import { usePlayerHomeQuery, useTogglePlayerFavoriteMutation } from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerLobbyPage() {
  const homeQuery = usePlayerHomeQuery();
  const favoriteMutation = useTogglePlayerFavoriteMutation();

  const handleToggleFavorite = (game: PlayerGameCardDto) => {
    void favoriteMutation.mutate({
      gameId: game.id,
      nextFavorite: !game.isFavorite,
    });
  };

  if (homeQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full rounded-[var(--radius-lg)]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-60 w-full" />
          <Skeleton className="h-60 w-full" />
          <Skeleton className="h-60 w-full" />
        </div>
      </div>
    );
  }

  if (homeQuery.isError || !homeQuery.data) {
    return (
      <ErrorState
        title="Player Home Unavailable"
        message={
          homeQuery.error instanceof ApiClientError
            ? homeQuery.error.message
            : 'Unable to load your Player lobby right now.'
        }
        onRetry={() => void homeQuery.refetch()}
      />
    );
  }

  const data = homeQuery.data;
  const sym = data.coinSymbol;

  return (
    <div className="space-y-8">
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-hero)] p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">Free-Play Player Portal</Badge>
              {data.maintenanceMode && (
                <Badge variant="warning">Scheduled Maintenance Active</Badge>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Welcome back, {data.player.displayName}
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              {data.branding.nonMonetaryNotice}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild size="sm">
                <Link to="/player/games">
                  <Gamepad2 className="h-4 w-4" />
                  Explore Games ({data.allGamesCount})
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/player/game-history">
                  Game History
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/player/coin-returns/new">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Request Coin Return
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:min-w-[320px]">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                <Coins className="h-3.5 w-3.5 text-[var(--accent-player)]" />
                Available {sym}
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                {formatCoinAmount(data.wallet.availableBalance)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Spendable points
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                Reserved {sym}
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                {formatCoinAmount(data.wallet.reservedBalance)}
              </p>
              <Link
                to="/player/wallet"
                className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--player-accent-electric)] hover:underline"
              >
                Wallet Details <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {data.featuredGames[0] ? (
        <section
          aria-label="Featured Arcade Spotlight"
          className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="relative aspect-[16/9] lg:col-span-7 lg:aspect-auto lg:min-h-[240px]">
              <img
                src={
                  data.featuredGames[0].thumbnailRef ??
                  (data.featuredGames[0].slug === 'ocean-hunter'
                    ? '/artwork/ocean-hunter-banner.svg'
                    : '/artwork/ocean-hunter-banner.svg')
                }
                alt={`${data.featuredGames[0].name} featured banner`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">Featured Arcade</Badge>
                  <Badge variant="neutral">
                    {data.featuredGames[0].categoryName ?? data.featuredGames[0].category}
                  </Badge>
                </div>
                <h2 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                  {data.featuredGames[0].name}
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                  {data.featuredGames[0].description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild size="sm">
                  <Link to={`/player/games/${data.featuredGames[0].slug}`}>
                    <Gamepad2 className="h-4 w-4" />
                    Play {data.featuredGames[0].name}
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/player/achievements">Achievements</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {data.homeSections.showAnnouncements &&
        (data.bannerAnnouncement || data.announcements.length > 0) && (
          <section aria-label="Platform announcements" className="space-y-2.5">
            {data.bannerAnnouncement && (
              <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs">
                <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--player-accent-electric)]" />
                <p className="text-[var(--text-primary)]">{data.bannerAnnouncement}</p>
              </div>
            )}
            {data.announcements.map((ann) => (
              <div
                key={ann.id}
                className="flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        ann.severity === 'MAINTENANCE'
                          ? 'warning'
                          : ann.severity === 'NOTICE'
                            ? 'success'
                            : 'neutral'
                      }
                    >
                      {ann.severity}
                    </Badge>
                    <h2 className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                      {ann.title}
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{ann.body}</p>
                </div>
                <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                  {new Date(ann.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </section>
        )}

      {data.homeSections.showCategories && data.categories.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Game Categories
            </h2>
            <Link
              to="/player/games"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--player-accent-electric)] hover:underline"
            >
              Browse All Games <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            {data.categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/player/games?category=${encodeURIComponent(cat.slug)}`}
                className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)] p-3 transition-colors hover:border-[var(--player-accent-electric)]"
              >
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {cat.name}
                </span>
                <span className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
                  {cat.gameCount ?? 0} title{cat.gameCount === 1 ? '' : 's'}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!data.lobbyEnabled && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-[var(--status-warning)]" />
              Game Lobby Currently Paused
            </CardTitle>
            <CardDescription>
              The administrator has temporarily paused game browsing. Wallet and coin return functions remain accessible.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {data.lobbyEnabled && data.homeSections.showFeatured && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
              <Sparkles className="h-4 w-4 text-[var(--player-accent-electric)]" />
              Featured Games
            </h2>
            <Link
              to="/player/games?featuredOnly=true"
              className="text-xs text-[var(--player-accent-electric)] hover:underline"
            >
              View featured
            </Link>
          </div>
          {data.featuredGames.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
              No featured games have been selected by the administrator yet. Browse the full catalog in Games.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.featuredGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  onToggleFavorite={handleToggleFavorite}
                  favoritePending={favoriteMutation.isPending}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {data.lobbyEnabled && data.homeSections.showFavorites && data.favoriteGames.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
              <Heart className="h-4 w-4 text-[var(--status-danger)]" />
              Your Favorites
            </h2>
            <Link
              to="/player/favorites"
              className="text-xs text-[var(--player-accent-electric)] hover:underline"
            >
              Manage favorites
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.favoriteGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                onToggleFavorite={handleToggleFavorite}
                favoritePending={favoriteMutation.isPending}
              />
            ))}
          </div>
        </section>
      )}

      {data.lobbyEnabled && data.homeSections.showNewGames && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Catalog Highlights
            </h2>
            <Link
              to="/player/games"
              className="text-xs text-[var(--player-accent-electric)] hover:underline"
            >
              View all ({data.allGamesCount})
            </Link>
          </div>
          {data.newGames.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
              No games are currently enabled in the catalog. Check back once your Super Admin publishes titles.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.newGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  onToggleFavorite={handleToggleFavorite}
                  favoritePending={favoriteMutation.isPending}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {data.homeSections.showRecentlyPlayed && (
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recently Played
              </h2>
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            No play history yet. Completed server-authoritative free-play rounds will appear here automatically.
          </p>
        </section>
      )}
    </div>
  );
}
