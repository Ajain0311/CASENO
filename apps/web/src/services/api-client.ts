import type { ApiErrorDetail, ApiResponse, ApiResponseMeta } from '@caseno/shared';
import { webConfig } from '@/config/env';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Kept strictly in memory (never stored in localStorage or sessionStorage)
let inMemoryCsrfToken: string | null = null;
let onSessionExpiredHandler: ((code: string) => void) | null = null;

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

export function getCsrfToken(): string | null {
  return inMemoryCsrfToken;
}

export function registerSessionExpiredHandler(
  handler: ((code: string) => void) | null,
): void {
  onSessionExpiredHandler = handler;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly requestId?: string;
  public readonly details?: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    requestId?: string,
    details?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipSessionExpiredHandler?: boolean;
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: ApiResponseMeta }> {
  const baseUrl = webConfig.apiBaseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;
  const method = (options.method ?? 'GET').toUpperCase();

  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (STATE_CHANGING_METHODS.has(method) && inMemoryCsrfToken && !headers.has('X-CSRF-Token')) {
    headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!payload) {
    throw new ApiClientError(
      response.status,
      'INVALID_RESPONSE',
      'The server returned an unreadable response.',
    );
  }

  if (!response.ok || !payload.success) {
    if (!payload.success) {
      if (
        response.status === 401 &&
        !options.skipSessionExpiredHandler &&
        (payload.error.code === 'SESSION_EXPIRED' || payload.error.code === 'SESSION_INVALID')
      ) {
        inMemoryCsrfToken = null;
        onSessionExpiredHandler?.(payload.error.code);
      }

      throw new ApiClientError(
        response.status,
        payload.error.code,
        payload.error.message,
        payload.meta.requestId,
        payload.error.details,
      );
    }

    throw new ApiClientError(
      response.status,
      'REQUEST_FAILED',
      `Request failed with status ${response.status}.`,
    );
  }

  return { data: payload.data, meta: payload.meta };
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const result = await apiRequestWithMeta<T>(path, options);
  return result.data;
}
