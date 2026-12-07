import type {
  AdminCoinReturnOverviewDto,
  AttachmentDto,
  CoinReturnRequestDetailDto,
  CoinReturnRequestDto,
  NotificationDto,
  PaginationMeta,
  PlayerCoinReturnOverviewDto,
  SignedAttachmentAccessDto,
  SuperAdminCoinReturnOverviewDto,
  UploadIntentResponseDto,
} from '@caseno/shared';
import type {
  ApproveCoinReturnInput,
  CancelCoinReturnInput,
  CreateCoinReturnInput,
  ListCoinReturnsQuery,
  ListNotificationsQuery,
  RejectCoinReturnInput,
  UploadIntentInput,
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

// =============================================================================
// Player Coin Return APIs
// =============================================================================
export function fetchPlayerCoinReturnOverview(): Promise<PlayerCoinReturnOverviewDto> {
  return apiRequest<PlayerCoinReturnOverviewDto>('/player/coin-returns/overview');
}

export async function fetchPlayerCoinReturns(
  query: Partial<ListCoinReturnsQuery>,
): Promise<{ items: CoinReturnRequestDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinReturnRequestDto[] }>(
    `/player/coin-returns${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchPlayerCoinReturnDetail(id: string): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>(`/player/coin-returns/${id}`);
}

export function submitPlayerCoinReturn(
  input: CreateCoinReturnInput,
): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>('/player/coin-returns', {
    method: 'POST',
    body: input,
  });
}

export function cancelPlayerCoinReturn(
  id: string,
  input: CancelCoinReturnInput,
): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>(`/player/coin-returns/${id}/cancel`, {
    method: 'POST',
    body: input,
  });
}

// =============================================================================
// Admin Coin Return APIs
// =============================================================================
export function fetchAdminCoinReturnOverview(): Promise<AdminCoinReturnOverviewDto> {
  return apiRequest<AdminCoinReturnOverviewDto>('/admin/coin-returns/overview');
}

export async function fetchAdminCoinReturns(
  query: Partial<ListCoinReturnsQuery>,
): Promise<{ items: CoinReturnRequestDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinReturnRequestDto[] }>(
    `/admin/coin-returns${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchAdminCoinReturnDetail(id: string): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>(`/admin/coin-returns/${id}`);
}

export function approveAdminCoinReturn(
  id: string,
  input: ApproveCoinReturnInput,
): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>(`/admin/coin-returns/${id}/approve`, {
    method: 'POST',
    body: input,
  });
}

export function rejectAdminCoinReturn(
  id: string,
  input: RejectCoinReturnInput,
): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>(`/admin/coin-returns/${id}/reject`, {
    method: 'POST',
    body: input,
  });
}

// =============================================================================
// Super Admin Coin Return Overview APIs
// =============================================================================
export function fetchSuperAdminCoinReturnOverview(): Promise<SuperAdminCoinReturnOverviewDto> {
  return apiRequest<SuperAdminCoinReturnOverviewDto>('/super-admin/coin-returns/overview');
}

export async function fetchSuperAdminCoinReturns(
  query: Partial<ListCoinReturnsQuery>,
): Promise<{ items: CoinReturnRequestDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinReturnRequestDto[] }>(
    `/super-admin/coin-returns${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchSuperAdminCoinReturnDetail(
  id: string,
): Promise<CoinReturnRequestDetailDto> {
  return apiRequest<CoinReturnRequestDetailDto>(`/super-admin/coin-returns/${id}`);
}

export function runSuperAdminReturnCleanup(): Promise<{
  expiredReturnRequests: number;
  cleanedAttachments: number;
  expiredSessions: number;
}> {
  return apiRequest('/super-admin/coin-returns/maintenance/cleanup', {
    method: 'POST',
  });
}

// =============================================================================
// Staged Private Attachment APIs
// =============================================================================
export async function computeFileSha256Hex(file: Blob): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function inspectBrowserImageDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const dims = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dims;
  } catch {
    return null;
  }
}

export function requestAttachmentUploadIntent(
  input: UploadIntentInput,
): Promise<UploadIntentResponseDto> {
  return apiRequest<UploadIntentResponseDto>('/attachments/upload-intent', {
    method: 'POST',
    body: input,
  });
}

export async function uploadToSignedStorageUrl(
  intent: UploadIntentResponseDto,
  file: File,
): Promise<void> {
  const res = await fetch(intent.uploadUrl, {
    method: intent.method,
    headers: intent.requiredHeaders,
    body: file,
  });
  if (!res.ok) {
    throw new Error(`Direct private storage upload failed (HTTP ${res.status}).`);
  }
}

export function completeAttachmentUpload(uploadSessionId: string): Promise<AttachmentDto> {
  return apiRequest<AttachmentDto>('/attachments/complete-upload', {
    method: 'POST',
    body: { uploadSessionId },
  });
}

export function fetchAuthorizedAttachmentAccess(
  attachmentId: string,
): Promise<SignedAttachmentAccessDto> {
  return apiRequest<SignedAttachmentAccessDto>(`/attachments/${attachmentId}/access`);
}

export function deleteUnclaimedStagedAttachment(
  attachmentId: string,
): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(`/attachments/${attachmentId}/unclaimed`, {
    method: 'DELETE',
  });
}

// =============================================================================
// In-App Notification APIs
// =============================================================================
export async function fetchNotifications(
  query: Partial<ListNotificationsQuery>,
): Promise<{
  items: NotificationDto[];
  unreadCount: number;
  pagination?: PaginationMeta;
}> {
  const { data, meta } = await apiRequestWithMeta<{
    items: NotificationDto[];
    unreadCount: number;
  }>(`/notifications${toQueryString(query)}`);
  return {
    items: data.items,
    unreadCount: data.unreadCount,
    pagination: meta.pagination,
  };
}

export function fetchUnreadNotificationCount(): Promise<{ unreadCount: number }> {
  return apiRequest<{ unreadCount: number }>('/notifications/unread-count');
}

export function markNotificationRead(id: string): Promise<NotificationDto> {
  return apiRequest<NotificationDto>(`/notifications/${id}/read`, { method: 'POST' });
}

export function markAllNotificationsRead(): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/notifications/read-all', { method: 'POST' });
}
