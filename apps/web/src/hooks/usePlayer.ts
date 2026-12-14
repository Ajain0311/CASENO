import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlayerGameCardDto, PlayerGameDetailDto, PlayerHomeDto } from '@caseno/shared';
import type {
  CompleteGameSessionInput,
  ListPlayerActivityQuery,
  ListPlayerGameHistoryQuery,
  ListPlayerGamesQuery,
  PaginationQuery,
  StartGameSessionInput,
  UpdateOwnPlayerProfileInput,
} from '@caseno/validation';
import {
  abandonPlayerGameSession,
  addPlayerFavorite,
  completePlayerGameSession,
  fetchPlayerAchievements,
  fetchPlayerActivity,
  fetchPlayerAnnouncements,
  fetchPlayerFavoriteGames,
  fetchPlayerGameCategories,
  fetchPlayerGameDetail,
  fetchPlayerGameHistory,
  fetchPlayerGames,
  fetchPlayerGameStats,
  fetchPlayerHome,
  fetchPlayerProfile,
  fetchPlayerSupport,
  fetchPublicPlatformOverview,
  pausePlayerGameSession,
  removePlayerFavorite,
  resumePlayerGameSession,
  startPlayerGameSession,
  updatePlayerProfile,
} from '@/services/player.service';

export function usePublicPlatformOverviewQuery() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: fetchPublicPlatformOverview,
    staleTime: 60_000,
  });
}

export function usePlayerHomeQuery() {
  return useQuery({
    queryKey: ['player', 'home'],
    queryFn: fetchPlayerHome,
  });
}

export function usePlayerGameCategoriesQuery() {
  return useQuery({
    queryKey: ['player', 'game-categories'],
    queryFn: fetchPlayerGameCategories,
    staleTime: 60_000,
  });
}

export function usePlayerGamesQuery(query: Partial<ListPlayerGamesQuery>) {
  return useQuery({
    queryKey: ['player', 'games', query],
    queryFn: () => fetchPlayerGames(query),
  });
}

export function usePlayerGameDetailQuery(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: ['player', 'game-detail', idOrSlug],
    queryFn: () => fetchPlayerGameDetail(idOrSlug!),
    enabled: Boolean(idOrSlug),
    staleTime: 60_000,
  });
}

export function usePlayerFavoritesQuery(query: Partial<PaginationQuery>) {
  return useQuery({
    queryKey: ['player', 'favorites', query],
    queryFn: () => fetchPlayerFavoriteGames(query),
  });
}

interface FavoriteRollbackContext {
  previousHome: PlayerHomeDto | undefined;
  previousGameQueries: Array<[readonly unknown[], { items: PlayerGameCardDto[] } | undefined]>;
  previousDetailQueries: Array<[readonly unknown[], PlayerGameDetailDto | undefined]>;
}

export function useTogglePlayerFavoriteMutation() {
  const qc = useQueryClient();

  return useMutation<
    { favorited: boolean; gameId: string },
    unknown,
    { gameId: string; nextFavorite: boolean },
    FavoriteRollbackContext
  >({
    mutationFn: async ({ gameId, nextFavorite }) =>
      nextFavorite ? addPlayerFavorite(gameId) : removePlayerFavorite(gameId),
    onMutate: async ({ gameId, nextFavorite }) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: ['player', 'home'] }),
        qc.cancelQueries({ queryKey: ['player', 'games'] }),
        qc.cancelQueries({ queryKey: ['player', 'game-detail'] }),
        qc.cancelQueries({ queryKey: ['player', 'favorites'] }),
      ]);

      const previousHome = qc.getQueryData<PlayerHomeDto>(['player', 'home']);
      const previousGameQueries = qc.getQueriesData<{ items: PlayerGameCardDto[] }>({
        queryKey: ['player', 'games'],
      });
      const previousDetailQueries = qc.getQueriesData<PlayerGameDetailDto>({
        queryKey: ['player', 'game-detail'],
      });

      const patchCard = (card: PlayerGameCardDto) =>
        card.id === gameId ? { ...card, isFavorite: nextFavorite } : card;

      if (previousHome) {
        qc.setQueryData<PlayerHomeDto>(['player', 'home'], {
          ...previousHome,
          featuredGames: previousHome.featuredGames.map(patchCard),
          newGames: previousHome.newGames.map(patchCard),
          favoriteGames: nextFavorite
            ? previousHome.favoriteGames
            : previousHome.favoriteGames.filter((g) => g.id !== gameId),
        });
      }

      for (const [key, value] of previousGameQueries) {
        if (value?.items) {
          qc.setQueryData(key, {
            ...value,
            items: value.items.map(patchCard),
          });
        }
      }

      for (const [key, value] of previousDetailQueries) {
        if (value && value.id === gameId) {
          qc.setQueryData(key, { ...value, isFavorite: nextFavorite });
        }
      }

      return { previousHome, previousGameQueries, previousDetailQueries };
    },
    onError: (_err, _vars, ctx) => {
      if (!ctx) return;
      if (ctx.previousHome) {
        qc.setQueryData(['player', 'home'], ctx.previousHome);
      }
      for (const [key, value] of ctx.previousGameQueries) {
        qc.setQueryData(key, value);
      }
      for (const [key, value] of ctx.previousDetailQueries) {
        qc.setQueryData(key, value);
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['player', 'home'] });
      void qc.invalidateQueries({ queryKey: ['player', 'games'] });
      void qc.invalidateQueries({ queryKey: ['player', 'game-detail'] });
      void qc.invalidateQueries({ queryKey: ['player', 'favorites'] });
    },
  });
}

export function usePlayerProfileQuery() {
  return useQuery({
    queryKey: ['player', 'profile'],
    queryFn: fetchPlayerProfile,
  });
}

export function useUpdatePlayerProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateOwnPlayerProfileInput) => updatePlayerProfile(input),
    onSuccess: (updated) => {
      qc.setQueryData(['player', 'profile'], updated);
      void qc.invalidateQueries({ queryKey: ['player', 'home'] });
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });
}

export function usePlayerActivityQuery(query: Partial<ListPlayerActivityQuery>) {
  return useQuery({
    queryKey: ['player', 'activity', query],
    queryFn: () => fetchPlayerActivity(query),
  });
}

export function usePlayerAnnouncementsQuery() {
  return useQuery({
    queryKey: ['player', 'announcements'],
    queryFn: fetchPlayerAnnouncements,
  });
}

export function usePlayerSupportQuery() {
  return useQuery({
    queryKey: ['player', 'support'],
    queryFn: fetchPlayerSupport,
  });
}

// =============================================================================
// Phase 8 — Free-Play Game Session, History, Stats & Achievements Hooks
// =============================================================================

export function useStartGameSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      idOrSlug,
      input,
    }: {
      idOrSlug: string;
      input: StartGameSessionInput;
    }) => startPlayerGameSession(idOrSlug, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['player', 'home'] });
      await qc.invalidateQueries({ queryKey: ['player', 'wallet'] });
      await qc.invalidateQueries({ queryKey: ['player', 'game-history'] });
      await qc.invalidateQueries({ queryKey: ['player', 'game-stats'] });
    },
  });
}

export function usePauseGameSessionMutation() {
  return useMutation({
    mutationFn: ({ sessionId, reason }: { sessionId: string; reason?: string }) =>
      pausePlayerGameSession(sessionId, reason),
  });
}

export function useResumeGameSessionMutation() {
  return useMutation({
    mutationFn: ({ sessionId, reason }: { sessionId: string; reason?: string }) =>
      resumePlayerGameSession(sessionId, reason),
  });
}

export function useAbandonGameSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, reason }: { sessionId: string; reason?: string }) =>
      abandonPlayerGameSession(sessionId, reason),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['player', 'home'] });
      await qc.invalidateQueries({ queryKey: ['player', 'wallet'] });
      await qc.invalidateQueries({ queryKey: ['player', 'game-history'] });
      await qc.invalidateQueries({ queryKey: ['player', 'game-stats'] });
    },
  });
}

export function useCompleteGameSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      sessionId,
      input,
    }: {
      sessionId: string;
      input: CompleteGameSessionInput;
    }) => completePlayerGameSession(sessionId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['player', 'home'] });
      await qc.invalidateQueries({ queryKey: ['player', 'wallet'] });
      await qc.invalidateQueries({ queryKey: ['player', 'game-history'] });
      await qc.invalidateQueries({ queryKey: ['player', 'game-stats'] });
      await qc.invalidateQueries({ queryKey: ['player', 'achievements'] });
      await qc.invalidateQueries({ queryKey: ['player', 'activity'] });
    },
  });
}

export function usePlayerGameHistoryQuery(
  query: Partial<ListPlayerGameHistoryQuery>,
) {
  return useQuery({
    queryKey: ['player', 'game-history', query],
    queryFn: () => fetchPlayerGameHistory(query),
  });
}

export function usePlayerGameStatsQuery() {
  return useQuery({
    queryKey: ['player', 'game-stats'],
    queryFn: fetchPlayerGameStats,
  });
}

export function usePlayerAchievementsQuery() {
  return useQuery({
    queryKey: ['player', 'achievements'],
    queryFn: fetchPlayerAchievements,
  });
}
