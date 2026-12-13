import { useMemo } from 'react';
import {
  ArrowRight,
  Clock,
  Coins,
  Heart,
  History,
  LayoutGrid,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PlayerGameCardDto } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/states';
import { FeaturedSpotlight } from '@/components/player/lobby/FeaturedSpotlight';
import { GameBrowser } from '@/components/player/lobby/GameBrowser';
import { GameGridSkeleton } from '@/components/player/lobby/GameGrid';
import { GameRail } from '@/components/player/lobby/GameRail';
import { LOBBY_CATALOG_QUERY, formatRelativeTime } from '@/components/player/lobby/lobby-utils';
import { useFavoriteToggle } from '@/components/player/lobby/useFavoriteToggle';
import { useLobbyFilters } from '@/components/player/lobby/useLobbyFilters';
import {
  usePlayerGameStatsQuery,
  usePlayerGamesQuery,
  usePlayerHomeQuery,
} from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

const RAIL_LIMIT = 12;

const quickLinkClass =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric)]';

function LobbySkeleton() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading lobby">
      <div className="h-24 w-full animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-surface-muted)]" />
      <div className="h-[300px] w-full animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-surface-muted)] sm:h-[340px] lg:h-[380px]" />
      <GameGridSkeleton count={5} />
      <span className="sr-only">Loading your lobby…</span>
    </div>
  );
}

export function PlayerLobbyPage() {
  const homeQuery = usePlayerHomeQuery();
  const catalogQuery = usePlayerGamesQuery(LOBBY_CATALOG_QUERY);
  const statsQuery = usePlayerGameStatsQuery();
  const filtersController = useLobbyFilters();
  const favorites = useFavoriteToggle();

  const catalog = catalogQuery.data?.items;

  const catalogById = useMemo(
    () => new Map((catalog ?? []).map((game) => [game.id, game])),
    [catalog],
  );

  const recentlyPlayed = useMemo(() => {
    if (!statsQuery.data) return [];
    return statsQuery.data
      .filter((s) => s.lastPlayedAt)
      .sort((a, b) => Date.parse(b.lastPlayedAt!) - Date.parse(a.lastPlayedAt!))
      .map((s) => catalogById.get(s.gameId))
      .filter((g): g is PlayerGameCardDto => Boolean(g))
      .slice(0, RAIL_LIMIT);
  }, [statsQuery.data, catalogById]);

  const lastPlayedById = useMemo(
    () => new Map((statsQuery.data ?? []).map((s) => [s.gameId, s.lastPlayedAt])),
    [statsQuery.data],
  );

  const favoriteGames = useMemo(
    () => (catalog ?? []).filter((g) => g.isFavorite).slice(0, RAIL_LIMIT),
    [catalog],
  );

  const newArrivals = useMemo(
    () =>
      [...(catalog ?? [])]
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, RAIL_LIMIT),
    [catalog],
  );

  // Prefer catalog copies (they carry live favourite state); fall back to the home payload.
  const spotlightGames = useMemo(() => {
    const featured = homeQuery.data?.featuredGames ?? [];
    if (featured.length > 0) return featured.map((g) => catalogById.get(g.id) ?? g);
    return (catalog ?? []).filter((g) => g.availabilityState === 'PLAYABLE').slice(0, 3);
  }, [homeQuery.data?.featuredGames, catalog, catalogById]);

  const captionForRecent = useMemo(
    () => (game: PlayerGameCardDto) => {
      const at = lastPlayedById.get(game.id);
      return at ? `Played ${formatRelativeTime(at)}` : undefined;
    },
    [lastPlayedById],
  );

  if (homeQuery.isLoading) return <LobbySkeleton />;

  if (homeQuery.isError || !homeQuery.data) {
    return (
      <ErrorState
        title="Lobby unavailable"
        message={
          homeQuery.error instanceof ApiClientError
            ? homeQuery.error.message
            : 'We could not load your lobby right now. Check your connection and try again.'
        }
        onRetry={() => void homeQuery.refetch()}
      />
    );
  }

  const data = homeQuery.data;
  const sym = data.coinSymbol;
  const sections = data.homeSections;

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Welcome + wallet summary */}
      <section
        aria-labelledby="lobby-welcome"
        className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-hero)] p-4 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,var(--player-border-glow),transparent_70%)]"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            {data.maintenanceMode && (
              <Badge variant="warning" className="mb-1">
                Scheduled maintenance active
              </Badge>
            )}
            <h1
              id="lobby-welcome"
              className="truncate text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl"
            >
              Welcome back, {data.player.displayName}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              {data.branding.nonMonetaryNotice}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:shrink-0">
            <Link
              to="/player/wallet"
              className="group flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--player-surface-interactive)] text-[var(--status-gold)]">
                <Coins className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Available {sym}
                </span>
                <span className="block font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                  {formatCoinAmount(data.wallet.availableBalance)}
                </span>
              </span>
              <span className="ml-auto border-l border-[var(--border-subtle)] pl-3 text-right">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">Reserved</span>
                <span className="block font-mono text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
                  {formatCoinAmount(data.wallet.reservedBalance)}
                </span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform motion-safe:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
              <span className="sr-only">Open wallet details</span>
            </Link>
            <nav aria-label="Quick links" className="flex flex-wrap gap-2">
              <Link to="/player/game-history" className={quickLinkClass}>
                <History className="h-4 w-4" aria-hidden="true" />
                History
              </Link>
              <Link to="/player/coin-returns/new" className={quickLinkClass}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Coin return
              </Link>
            </nav>
          </div>
        </div>
      </section>

      {data.lobbyEnabled && sections.showFeatured && spotlightGames.length > 0 && (
        <FeaturedSpotlight games={spotlightGames} />
      )}

      {sections.showAnnouncements && (data.bannerAnnouncement || data.announcements.length > 0) && (
        <section aria-label="Platform announcements" className="space-y-2.5">
          {data.bannerAnnouncement && (
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-sm">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <p className="text-[var(--text-primary)]">{data.bannerAnnouncement}</p>
            </div>
          )}
          {data.announcements.map((ann) => (
            <article
              key={ann.id}
              className="flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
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
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">{ann.title}</h2>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">{ann.body}</p>
              </div>
              <time dateTime={ann.createdAt} className="shrink-0 text-[11px] text-[var(--text-muted)]">
                {new Date(ann.createdAt).toLocaleDateString()}
              </time>
            </article>
          ))}
        </section>
      )}

      {!data.lobbyEnabled ? (
        <section
          aria-labelledby="lobby-paused"
          className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-5"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
          <div className="space-y-1">
            <h2 id="lobby-paused" className="text-base font-semibold text-[var(--text-primary)]">
              Game lobby paused
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Game browsing is temporarily paused by the administrator. Your wallet and coin return
              pages remain available.
            </p>
          </div>
        </section>
      ) : (
        <>
          {sections.showRecentlyPlayed && (
            <GameRail
              title="Recently played"
              icon={<Clock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />}
              games={recentlyPlayed}
              loading={(statsQuery.isLoading || catalogQuery.isLoading) && recentlyPlayed.length === 0}
              action={recentlyPlayed.length > 0 ? { to: '/player/game-history', label: 'History' } : undefined}
              captionFor={captionForRecent}
              onToggleFavorite={favorites.toggle}
              isFavoritePending={favorites.isPending}
              emptyMessage={
                statsQuery.isError
                  ? undefined
                  : 'Games you play will appear here so you can jump straight back in.'
              }
            />
          )}

          {sections.showFavorites && favoriteGames.length > 0 && (
            <GameRail
              title="Your favourites"
              icon={<Heart className="h-4 w-4 fill-current text-[var(--status-danger)]" aria-hidden="true" />}
              games={favoriteGames}
              action={{ to: '/player/favorites', label: 'See all' }}
              onToggleFavorite={favorites.toggle}
              isFavoritePending={favorites.isPending}
            />
          )}

          {sections.showNewGames && newArrivals.length > 0 && (
            <GameRail
              title="New arrivals"
              icon={<Sparkles className="h-4 w-4 text-[var(--status-gold)]" aria-hidden="true" />}
              games={newArrivals}
              action={{ to: '/player/games?sort=newest', label: 'See all' }}
              onToggleFavorite={favorites.toggle}
              isFavoritePending={favorites.isPending}
            />
          )}

          <GameBrowser
            title="All games"
            titleIcon={<LayoutGrid className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />}
            games={catalog}
            totalItems={catalogQuery.data?.pagination?.totalItems}
            isLoading={catalogQuery.isLoading}
            isError={catalogQuery.isError}
            error={catalogQuery.error}
            onRetry={() => void catalogQuery.refetch()}
            categories={data.categories}
            showCategories={sections.showCategories}
            controller={filtersController}
            onToggleFavorite={favorites.toggle}
            isFavoritePending={favorites.isPending}
          />
        </>
      )}
    </div>
  );
}
