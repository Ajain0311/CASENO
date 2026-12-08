import type {
  GameCategoryDto,
  GameSessionCompletionResponseDto,
  GameSessionDto,
  PaginationMeta,
  PlatformAnnouncementDto,
  PlayerAchievementsOverviewDto,
  PlayerActivityItemDto,
  PlayerGameCardDto,
  PlayerGameDetailDto,
  PlayerGameHistoryItemDto,
  PlayerGameStatsDto,
  PlayerHomeDto,
  PlayerProfileDto,
  PlayerSupportDto,
  PublicPlatformOverviewDto,
} from '@caseno/shared';
import type {
  CompleteGameSessionInput,
  ListPlayerActivityQuery,
  ListPlayerGameHistoryQuery,
  ListPlayerGamesQuery,
  PaginationQuery,
  StartGameSessionInput,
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

// =============================================================================
// Phase 8 — Free-Play Game Sessions, History, Stats & Achievements
// =============================================================================

export function startPlayerGameSession(
  idOrSlug: string,
  input: StartGameSessionInput,
): Promise<GameSessionDto> {
  return apiRequest<GameSessionDto>(
    `/player/games/${encodeURIComponent(idOrSlug)}/sessions`,
    { method: 'POST', body: input },
  );
}

export function fetchPlayerGameSession(sessionId: string): Promise<GameSessionDto> {
  return apiRequest<GameSessionDto>(
    `/player/game-sessions/${encodeURIComponent(sessionId)}`,
  );
}

export function pausePlayerGameSession(
  sessionId: string,
  reason?: string,
): Promise<GameSessionDto> {
  return apiRequest<GameSessionDto>(
    `/player/game-sessions/${encodeURIComponent(sessionId)}/pause`,
    { method: 'POST', body: reason ? { reason } : {} },
  );
}

export function resumePlayerGameSession(
  sessionId: string,
  reason?: string,
): Promise<GameSessionDto> {
  return apiRequest<GameSessionDto>(
    `/player/game-sessions/${encodeURIComponent(sessionId)}/resume`,
    { method: 'POST', body: reason ? { reason } : {} },
  );
}

export function abandonPlayerGameSession(
  sessionId: string,
  reason?: string,
): Promise<GameSessionDto> {
  return apiRequest<GameSessionDto>(
    `/player/game-sessions/${encodeURIComponent(sessionId)}/abandon`,
    { method: 'POST', body: reason ? { reason } : {} },
  );
}

export function completePlayerGameSession(
  sessionId: string,
  input: CompleteGameSessionInput,
): Promise<GameSessionCompletionResponseDto> {
  return apiRequest<GameSessionCompletionResponseDto>(
    `/player/game-sessions/${encodeURIComponent(sessionId)}/complete`,
    { method: 'POST', body: input },
  );
}

export async function fetchPlayerGameHistory(
  query: Partial<ListPlayerGameHistoryQuery>,
): Promise<{ items: PlayerGameHistoryItemDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: PlayerGameHistoryItemDto[] }>(
    `/player/game-history${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export async function fetchPlayerGameStats(): Promise<PlayerGameStatsDto[]> {
  const data = await apiRequest<{ items: PlayerGameStatsDto[] }>('/player/game-stats');
  return data.items;
}

export function fetchPlayerAchievements(): Promise<PlayerAchievementsOverviewDto> {
  return apiRequest<PlayerAchievementsOverviewDto>('/player/achievements');
}
