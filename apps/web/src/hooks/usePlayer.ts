import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlayerGameCardDto, PlayerGameDetailDto, PlayerHomeDto } from '@caseno/shared';
import type {
  ListPlayerActivityQuery,
  ListPlayerGamesQuery,
  PaginationQuery,
  UpdateOwnPlayerProfileInput,
} from '@caseno/validation';
import {
  addPlayerFavorite,
  fetchPlayerActivity,
  fetchPlayerAnnouncements,
  fetchPlayerFavoriteGames,
  fetchPlayerGameCategories,
  fetchPlayerGameDetail,
  fetchPlayerGames,
  fetchPlayerHome,
  fetchPlayerProfile,
  fetchPlayerSupport,
  fetchPublicPlatformOverview,
  removePlayerFavorite,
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
