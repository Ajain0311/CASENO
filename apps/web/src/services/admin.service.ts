import type {
  AdminDashboardDto,
  AdminEffectiveSettingsDto,
  AdminGameActivityOverviewDto,
  AdminPlayerDetailDto,
  AdminPlayerGameHistoryItemDto,
  AdminPlayerSummaryDto,
  AdminProfileDto,
  AuditLogItemDto,
  CreatePlayerResultDto,
  PaginationMeta,
  ResetPlayerPasswordResultDto,
} from '@caseno/shared';
import type {
  CreatePlayerInput,
  ListAdminActivityQuery,
  ListAdminPlayersQuery,
  PaginationQuery,
  ResetPlayerPasswordInput,
  UpdateOwnAdminProfileInput,
  UpdatePlayerProfileInput,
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

export function fetchAdminDashboard(): Promise<AdminDashboardDto> {
  return apiRequest<AdminDashboardDto>('/admin/dashboard');
}

export async function fetchAdminPlayers(
  query: Partial<ListAdminPlayersQuery>,
): Promise<{ items: AdminPlayerSummaryDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: AdminPlayerSummaryDto[] }>(
    `/admin/players${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function createAdminPlayer(
  input: CreatePlayerInput,
): Promise<CreatePlayerResultDto> {
  return apiRequest<CreatePlayerResultDto>('/admin/players', {
    method: 'POST',
    body: input,
  });
}

export function fetchAdminPlayerDetail(
  playerId: string,
): Promise<AdminPlayerDetailDto> {
  return apiRequest<AdminPlayerDetailDto>(
    `/admin/players/${encodeURIComponent(playerId)}`,
  );
}

export function updateAdminPlayerProfile(
  playerId: string,
  input: UpdatePlayerProfileInput,
): Promise<AdminPlayerDetailDto> {
  return apiRequest<AdminPlayerDetailDto>(
    `/admin/players/${encodeURIComponent(playerId)}/profile`,
    { method: 'PATCH', body: input },
  );
}

export function suspendAdminPlayer(
  playerId: string,
  reason: string,
): Promise<AdminPlayerDetailDto> {
  return apiRequest<AdminPlayerDetailDto>(
    `/admin/players/${encodeURIComponent(playerId)}/suspend`,
    { method: 'POST', body: { reason } },
  );
}

export function activateAdminPlayer(
  playerId: string,
): Promise<AdminPlayerDetailDto> {
  return apiRequest<AdminPlayerDetailDto>(
    `/admin/players/${encodeURIComponent(playerId)}/activate`,
    { method: 'POST' },
  );
}

export function resetAdminPlayerPassword(
  playerId: string,
  input: ResetPlayerPasswordInput,
): Promise<ResetPlayerPasswordResultDto> {
  return apiRequest<ResetPlayerPasswordResultDto>(
    `/admin/players/${encodeURIComponent(playerId)}/reset-password`,
    { method: 'POST', body: input },
  );
}

export function revokeAdminPlayerSessions(
  playerId: string,
): Promise<{ revokedCount: number }> {
  return apiRequest<{ revokedCount: number }>(
    `/admin/players/${encodeURIComponent(playerId)}/revoke-sessions`,
    { method: 'POST' },
  );
}

export async function fetchAdminPlayerActivity(
  playerId: string,
  query: Partial<PaginationQuery>,
): Promise<{ items: AuditLogItemDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: AuditLogItemDto[] }>(
    `/admin/players/${encodeURIComponent(playerId)}/activity${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchAdminProfile(): Promise<AdminProfileDto> {
  return apiRequest<AdminProfileDto>('/admin/profile');
}

export function updateOwnAdminProfile(
  input: UpdateOwnAdminProfileInput,
): Promise<AdminProfileDto> {
  return apiRequest<AdminProfileDto>('/admin/profile', {
    method: 'PATCH',
    body: input,
  });
}

export async function fetchAdminActivity(
  query: Partial<ListAdminActivityQuery>,
): Promise<{ items: AuditLogItemDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: AuditLogItemDto[] }>(
    `/admin/activity${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchAdminEffectiveSettings(): Promise<AdminEffectiveSettingsDto> {
  return apiRequest<AdminEffectiveSettingsDto>('/admin/settings');
}

export function fetchAdminGameActivity(): Promise<AdminGameActivityOverviewDto> {
  return apiRequest<AdminGameActivityOverviewDto>('/admin/game-activity');
}

export async function fetchAdminPlayerGameHistory(
  playerId: string,
  query: Partial<PaginationQuery>,
): Promise<{ items: AdminPlayerGameHistoryItemDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{
    items: AdminPlayerGameHistoryItemDto[];
  }>(`/admin/players/${encodeURIComponent(playerId)}/game-history${toQueryString(query)}`);
  return { items: data.items, pagination: meta.pagination };
}
