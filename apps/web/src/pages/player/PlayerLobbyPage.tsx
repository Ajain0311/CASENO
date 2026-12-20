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
import { getGameReleaseTimestamp, isNewGame } from '@caseno/shared/gaming';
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
  'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]';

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
        .sort((a, b) => {
          const aKey = a.engineKey ?? a.slug;
          const bKey = b.engineKey ?? b.slug;
          const aNew = Number(isNewGame(aKey));
          const bNew = Number(isNewGame(bKey));
          if (bNew !== aNew) return bNew - aNew;
          if (aNew && bNew) {
            const diff = (getGameReleaseTimestamp(bKey) ?? 0) - (getGameReleaseTimestamp(aKey) ?? 0);
            if (diff !== 0) return diff;
          }
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        })
        .slice(0, RAIL_LIMIT),
    [catalog],
  );

  // Only games the administrator actually featured; prefer catalog copies (live favourite state).
  const spotlightGames = useMemo(
    () => (homeQuery.data?.featuredGames ?? []).map((g) => catalogById.get(g.id) ?? g),
    [homeQuery.data?.featuredGames, catalogById],
  );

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
    <div className="space-y-6 sm:space-y-8">
      {data.maintenanceMode && (
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2 text-xs font-medium text-[var(--status-warning-fg)]">
          <span>Scheduled maintenance active</span>
        </div>
      )}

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
