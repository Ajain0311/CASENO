import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ROLE_NAMES, type RoleName } from '@caseno/shared';
import { setCsrfToken } from '@/services/api-client';
import {
  changePassword,
  confirmMfaEnrollment,
  fetchCurrentUser,
  fetchSessions,
  login,
  logout,
  revokeSession,
  startMfaEnrollment,
  verifyMfaChallenge,
} from '@/services/auth.service';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;
export const SESSIONS_QUERY_KEY = ['auth', 'sessions'] as const;

export function getRoleHomePath(role: RoleName): string {
  switch (role) {
    case ROLE_NAMES.SUPER_ADMIN:
      return '/super-admin';
    case ROLE_NAMES.ADMIN:
      return '/admin';
    case ROLE_NAMES.PLAYER:
      return '/player';
  }
}

export function useCurrentUser() {
  return useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      setCsrfToken(null);
      queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY });
      queryClient.removeQueries({ queryKey: SESSIONS_QUERY_KEY });
    },
  });
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changePassword,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
    },
  });
}

export function useSessionsQuery() {
  return useQuery({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: fetchSessions,
  });
}

export function useRevokeSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeSession,
    onSuccess: async (data) => {
      if (data.revokedCurrentSession) {
        setCsrfToken(null);
        queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY });
      } else {
        await queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
      }
    },
  });
}

export function useStartMfaEnrollmentMutation() {
  return useMutation({
    mutationFn: startMfaEnrollment,
  });
}

export function useConfirmMfaEnrollmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: confirmMfaEnrollment,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}

export function useVerifyMfaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: verifyMfaChallenge,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}
