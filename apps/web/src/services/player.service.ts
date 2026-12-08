import type {
  GameCategoryDto,
  PaginationMeta,
  PlatformAnnouncementDto,
  PlayerActivityItemDto,
  PlayerGameCardDto,
  PlayerGameDetailDto,
  PlayerHomeDto,
  PlayerProfileDto,
  PlayerSupportDto,
  PublicPlatformOverviewDto,
} from '@caseno/shared';
import type {
  ListPlayerActivityQuery,
  ListPlayerGamesQuery,
  PaginationQuery,
  UpdateOwnPlayerProfileInput,
} from '@caseno/validation';
import { apiRequest, apiRequestWithMeta } from './api-client';

function toQueryString(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function fetchPublicPlatformOverview(): Promise<PublicPlatformOverviewDto> {
  return apiRequest<PublicPlatformOverviewDto>('/public-config');
}

export function fetchPlayerHome(): Promise<PlayerHomeDto> {
  return apiRequest<PlayerHomeDto>('/player/home');
}

export async function fetchPlayerGameCategories(): Promise<GameCategoryDto[]> {
  const res = await apiRequest<{ items: GameCategoryDto[] }>('/player/game-categories');
  return res.items;
}

export async function fetchPlayerGames(
  query: Partial<ListPlayerGamesQuery>,
): Promise<{ items: PlayerGameCardDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: PlayerGameCardDto[] }>(
    `/player/games${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchPlayerGameDetail(idOrSlug: string): Promise<PlayerGameDetailDto> {
  return apiRequest<PlayerGameDetailDto>(`/player/games/${idOrSlug}`);
}

export async function fetchPlayerFavoriteGames(
  query: Partial<PaginationQuery>,
): Promise<{ items: PlayerGameCardDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: PlayerGameCardDto[] }>(
    `/player/favorites${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function addPlayerFavorite(
  gameId: string,
): Promise<{ favorited: true; gameId: string }> {
  return apiRequest<{ favorited: true; gameId: string }>(`/player/favorites/${gameId}`, {
    method: 'POST',
  });
}

export function removePlayerFavorite(
  gameId: string,
): Promise<{ favorited: false; gameId: string }> {
  return apiRequest<{ favorited: false; gameId: string }>(`/player/favorites/${gameId}`, {
    method: 'DELETE',
  });
}

export function fetchPlayerProfile(): Promise<PlayerProfileDto> {
  return apiRequest<PlayerProfileDto>('/player/profile');
}

export function updatePlayerProfile(
  input: UpdateOwnPlayerProfileInput,
): Promise<PlayerProfileDto> {
  return apiRequest<PlayerProfileDto>('/player/profile', {
    method: 'PATCH',
    body: input,
  });
}

export async function fetchPlayerActivity(
  query: Partial<ListPlayerActivityQuery>,
): Promise<{ items: PlayerActivityItemDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: PlayerActivityItemDto[] }>(
    `/player/activity${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchPlayerAnnouncements(): Promise<{
  bannerAnnouncement: string | null;
  items: PlatformAnnouncementDto[];
}> {
  return apiRequest('/player/announcements');
}

export function fetchPlayerSupport(): Promise<PlayerSupportDto> {
  return apiRequest<PlayerSupportDto>('/player/support');
}
