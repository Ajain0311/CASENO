import type {
  AuthMeDto,
  AuthSessionDto,
  LoginResultDto,
  MfaEnrollConfirmDto,
  MfaEnrollSetupDto,
} from '@caseno/shared';
import type { ChangePasswordInput, LoginInput } from '@caseno/validation';
import { apiRequest, setCsrfToken } from './api-client';

export async function login(input: LoginInput): Promise<LoginResultDto> {
  const result = await apiRequest<LoginResultDto>('/auth/login', {
    method: 'POST',
    body: input,
    skipSessionExpiredHandler: true,
  });
  setCsrfToken(result.csrfToken);
  return result;
}

export async function logout(): Promise<void> {
  try {
    await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      skipSessionExpiredHandler: true,
    });
  } finally {
    setCsrfToken(null);
  }
}

export async function fetchCurrentUser(): Promise<AuthMeDto> {
  const data = await apiRequest<AuthMeDto>('/auth/me', {
    skipSessionExpiredHandler: true,
  });
  setCsrfToken(data.csrfToken);
  return data;
}

export async function changePassword(
  input: ChangePasswordInput,
): Promise<{ passwordChanged: boolean; csrfToken: string }> {
  const result = await apiRequest<{ passwordChanged: boolean; csrfToken: string }>(
    '/auth/change-password',
    {
      method: 'POST',
      body: input,
    },
  );
  setCsrfToken(result.csrfToken);
  return result;
}

export async function fetchSessions(): Promise<AuthSessionDto[]> {
  const data = await apiRequest<{ sessions: AuthSessionDto[] }>('/auth/sessions');
  return data.sessions;
}

export function revokeSession(
  sessionId: string,
): Promise<{ revoked: boolean; revokedCurrentSession: boolean }> {
  return apiRequest<{ revoked: boolean; revokedCurrentSession: boolean }>(
    `/auth/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function startMfaEnrollment(): Promise<MfaEnrollSetupDto> {
  return apiRequest<MfaEnrollSetupDto>('/auth/mfa/enroll/start', {
    method: 'POST',
  });
}

export async function confirmMfaEnrollment(
  code: string,
): Promise<MfaEnrollConfirmDto & { csrfToken: string }> {
  const result = await apiRequest<MfaEnrollConfirmDto & { csrfToken: string }>(
    '/auth/mfa/enroll/confirm',
    {
      method: 'POST',
      body: { code },
    },
  );
  setCsrfToken(result.csrfToken);
  return result;
}

export async function verifyMfaChallenge(code: string): Promise<LoginResultDto> {
  const result = await apiRequest<LoginResultDto>('/auth/mfa/verify', {
    method: 'POST',
    body: { code },
  });
  setCsrfToken(result.csrfToken);
  return result;
}
