import type {
  AdminDetailDto,
  AdminSummaryDto,
  AuditLogDetailDto,
  AuditLogItemDto,
  BusinessSettingItemDto,
  CreateAdminResultDto,
  GameCatalogItemDto,
  GameCategoryDto,
  GlobalPlayerDetailDto,
  GlobalPlayerSummaryDto,
  PaginationMeta,
  PlatformAnnouncementDto,
  ResetAdminPasswordResultDto,
  SettingHistoryItemDto,
  SuperAdminDashboardDto,
  SuperAdminFlaggedGameSessionDto,
  SuperAdminGameConfigurationDto,
  SuperAdminGameStatisticsDto,
  SuperAdminSecurityOverviewDto,
} from '@caseno/shared';
import type {
  CreateAdminInput,
  CreateAnnouncementInput,
  CreateGameCatalogInput,
  CreateGameCategoryInput,
  ListAdminsQuery,
  ListAuditLogsQuery,
  ListPlayersQuery,
  ResetAdminPasswordInput,
  UpdateAdminProfileInput,
  UpdateAnnouncementInput,
  UpdateBusinessSettingInput,
  UpdateGameCatalogInput,
  UpdateGameCategoryInput,
  UpdateGameConfigurationInput,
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

export function fetchSuperAdminDashboard(): Promise<SuperAdminDashboardDto> {
  return apiRequest<SuperAdminDashboardDto>('/super-admin/dashboard');
}

export async function fetchAdmins(
  query: Partial<ListAdminsQuery>,
): Promise<{ items: AdminSummaryDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: AdminSummaryDto[] }>(
    `/super-admin/admins${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function createAdmin(input: CreateAdminInput): Promise<CreateAdminResultDto> {
  return apiRequest<CreateAdminResultDto>('/super-admin/admins', {
    method: 'POST',
    body: input,
  });
}

export function fetchAdminDetail(adminId: string): Promise<AdminDetailDto> {
  return apiRequest<AdminDetailDto>(`/super-admin/admins/${encodeURIComponent(adminId)}`);
}

export function updateAdminProfile(
  adminId: string,
  input: UpdateAdminProfileInput,
): Promise<AdminDetailDto> {
  return apiRequest<AdminDetailDto>(
    `/super-admin/admins/${encodeURIComponent(adminId)}/profile`,
    { method: 'PATCH', body: input },
  );
}

export function suspendAdmin(adminId: string, reason: string): Promise<AdminDetailDto> {
  return apiRequest<AdminDetailDto>(
    `/super-admin/admins/${encodeURIComponent(adminId)}/suspend`,
    { method: 'POST', body: { reason } },
  );
}

export function activateAdmin(adminId: string): Promise<AdminDetailDto> {
  return apiRequest<AdminDetailDto>(
    `/super-admin/admins/${encodeURIComponent(adminId)}/activate`,
    { method: 'POST' },
  );
}

export function resetAdminPassword(
  adminId: string,
  input: ResetAdminPasswordInput,
): Promise<ResetAdminPasswordResultDto> {
  return apiRequest<ResetAdminPasswordResultDto>(
    `/super-admin/admins/${encodeURIComponent(adminId)}/reset-password`,
    { method: 'POST', body: input },
  );
}

export function revokeAdminSessions(
  adminId: string,
): Promise<{ revokedCount: number }> {
  return apiRequest<{ revokedCount: number }>(
    `/super-admin/admins/${encodeURIComponent(adminId)}/revoke-sessions`,
    { method: 'POST' },
  );
}

export async function fetchGlobalPlayers(
  query: Partial<ListPlayersQuery>,
): Promise<{ items: GlobalPlayerSummaryDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: GlobalPlayerSummaryDto[] }>(
    `/super-admin/players${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchGlobalPlayerDetail(
  playerId: string,
): Promise<GlobalPlayerDetailDto> {
  return apiRequest<GlobalPlayerDetailDto>(
    `/super-admin/players/${encodeURIComponent(playerId)}`,
  );
}

export function suspendPlayer(
  playerId: string,
  reason: string,
): Promise<GlobalPlayerDetailDto> {
  return apiRequest<GlobalPlayerDetailDto>(
    `/super-admin/players/${encodeURIComponent(playerId)}/suspend`,
    { method: 'POST', body: { reason } },
  );
}

export function activatePlayer(playerId: string): Promise<GlobalPlayerDetailDto> {
  return apiRequest<GlobalPlayerDetailDto>(
    `/super-admin/players/${encodeURIComponent(playerId)}/activate`,
    { method: 'POST' },
  );
}

export function revokePlayerSessions(
  playerId: string,
): Promise<{ revokedCount: number }> {
  return apiRequest<{ revokedCount: number }>(
    `/super-admin/players/${encodeURIComponent(playerId)}/revoke-sessions`,
    { method: 'POST' },
  );
}

export async function fetchBusinessSettings(): Promise<BusinessSettingItemDto[]> {
  const data = await apiRequest<{ items: BusinessSettingItemDto[] }>(
    '/super-admin/settings',
  );
  return data.items;
}

export async function fetchSettingHistory(
  key: string,
): Promise<SettingHistoryItemDto[]> {
  const data = await apiRequest<{ items: SettingHistoryItemDto[] }>(
    `/super-admin/settings/${encodeURIComponent(key)}/history`,
  );
  return data.items;
}

export function updateBusinessSetting(
  key: string,
  input: UpdateBusinessSettingInput,
): Promise<BusinessSettingItemDto> {
  return apiRequest<BusinessSettingItemDto>(
    `/super-admin/settings/${encodeURIComponent(key)}`,
    { method: 'PATCH', body: input },
  );
}

export function resetBusinessSetting(key: string): Promise<BusinessSettingItemDto> {
  return apiRequest<BusinessSettingItemDto>(
    `/super-admin/settings/${encodeURIComponent(key)}/reset`,
    { method: 'POST' },
  );
}

export async function fetchGameCatalog(): Promise<GameCatalogItemDto[]> {
  const data = await apiRequest<{ items: GameCatalogItemDto[] }>('/super-admin/games');
  return data.items;
}

export function createGameCatalog(
  input: CreateGameCatalogInput,
): Promise<GameCatalogItemDto> {
  return apiRequest<GameCatalogItemDto>('/super-admin/games', {
    method: 'POST',
    body: input,
  });
}

export function updateGameCatalog(
  gameId: string,
  input: UpdateGameCatalogInput,
): Promise<GameCatalogItemDto> {
  return apiRequest<GameCatalogItemDto>(
    `/super-admin/games/${encodeURIComponent(gameId)}`,
    { method: 'PATCH', body: input },
  );
}

export function toggleGameCatalogEnabled(
  gameId: string,
  enabled: boolean,
): Promise<GameCatalogItemDto> {
  return apiRequest<GameCatalogItemDto>(
    `/super-admin/games/${encodeURIComponent(gameId)}/${enabled ? 'enable' : 'disable'}`,
    { method: 'POST' },
  );
}

export async function reorderGames(
  orderedIds: string[],
): Promise<GameCatalogItemDto[]> {
  const data = await apiRequest<{ items: GameCatalogItemDto[] }>(
    '/super-admin/games/reorder',
    { method: 'PATCH', body: { orderedIds } },
  );
  return data.items;
}

export async function fetchAuditLogs(
  query: Partial<ListAuditLogsQuery>,
): Promise<{ items: AuditLogItemDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: AuditLogItemDto[] }>(
    `/super-admin/audit-logs${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchAuditLogDetail(auditId: string): Promise<AuditLogDetailDto> {
  return apiRequest<AuditLogDetailDto>(
    `/super-admin/audit-logs/${encodeURIComponent(auditId)}`,
  );
}

export function fetchSuperAdminSecurityOverview(): Promise<SuperAdminSecurityOverviewDto> {
  return apiRequest<SuperAdminSecurityOverviewDto>('/super-admin/security');
}

export async function fetchSuperAdminGameCategories(): Promise<GameCategoryDto[]> {
  const data = await apiRequest<{ items: GameCategoryDto[] }>('/super-admin/game-categories');
  return data.items;
}

export function createSuperAdminGameCategory(
  input: CreateGameCategoryInput,
): Promise<GameCategoryDto> {
  return apiRequest<GameCategoryDto>('/super-admin/game-categories', {
    method: 'POST',
    body: input,
  });
}

export function updateSuperAdminGameCategory(
  categoryId: string,
  input: UpdateGameCategoryInput,
): Promise<GameCategoryDto> {
  return apiRequest<GameCategoryDto>(
    `/super-admin/game-categories/${encodeURIComponent(categoryId)}`,
    { method: 'PATCH', body: input },
  );
}

export async function reorderSuperAdminGameCategories(
  orderedIds: string[],
): Promise<GameCategoryDto[]> {
  const data = await apiRequest<{ items: GameCategoryDto[] }>(
    '/super-admin/game-categories/reorder',
    { method: 'PATCH', body: { orderedIds } },
  );
  return data.items;
}

export async function fetchSuperAdminAnnouncements(): Promise<PlatformAnnouncementDto[]> {
  const data = await apiRequest<{ items: PlatformAnnouncementDto[] }>(
    '/super-admin/announcements',
  );
  return data.items;
}

export function createSuperAdminAnnouncement(
  input: CreateAnnouncementInput,
): Promise<PlatformAnnouncementDto> {
  return apiRequest<PlatformAnnouncementDto>('/super-admin/announcements', {
    method: 'POST',
    body: input,
  });
}

export function updateSuperAdminAnnouncement(
  id: string,
  input: UpdateAnnouncementInput,
): Promise<PlatformAnnouncementDto> {
  return apiRequest<PlatformAnnouncementDto>(
    `/super-admin/announcements/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: input },
  );
}

export function deleteSuperAdminAnnouncement(id: string): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(
    `/super-admin/announcements/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export function initializeSuperAdminDefaultGames(): Promise<{
  inserted: string[];
  skippedExisting: string[];
}> {
  return apiRequest('/super-admin/games/initialize-catalog', { method: 'POST' });
}

export function fetchSuperAdminGameStatistics(
  gameId: string,
): Promise<SuperAdminGameStatisticsDto> {
  return apiRequest<SuperAdminGameStatisticsDto>(
    `/super-admin/games/${encodeURIComponent(gameId)}/statistics`,
  );
}

export function fetchSuperAdminGameConfiguration(
  gameId: string,
): Promise<SuperAdminGameConfigurationDto> {
  return apiRequest<SuperAdminGameConfigurationDto>(
    `/super-admin/games/${encodeURIComponent(gameId)}/configuration`,
  );
}

export async function fetchSuperAdminFlaggedGameSessions(): Promise<
  SuperAdminFlaggedGameSessionDto[]
> {
  const data = await apiRequest<{ items: SuperAdminFlaggedGameSessionDto[] }>(
    '/super-admin/games/flagged-sessions',
  );
  return data.items;
}

export function reviewSuperAdminFlaggedGameSession(
  sessionId: string,
  decision: 'APPROVE' | 'VOID',
  reason: string,
): Promise<{ sessionId: string; settlementStatus: string; validationStatus: string }> {
  return apiRequest(`/super-admin/games/flagged-sessions/${encodeURIComponent(sessionId)}/review`, {
    method: 'POST',
    body: { decision, reason },
  });
}

export function updateSuperAdminGameConfiguration(
  gameId: string,
  input: UpdateGameConfigurationInput,
): Promise<SuperAdminGameConfigurationDto> {
  return apiRequest<SuperAdminGameConfigurationDto>(
    `/super-admin/games/${encodeURIComponent(gameId)}/configuration`,
    { method: 'PATCH', body: input },
  );
}
