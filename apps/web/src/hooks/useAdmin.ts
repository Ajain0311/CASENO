import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreatePlayerInput,
  ListAdminActivityQuery,
  ListAdminPlayersQuery,
  PaginationQuery,
  ResetPlayerPasswordInput,
  UpdateOwnAdminProfileInput,
  UpdatePlayerProfileInput,
} from '@caseno/validation';
import { AUTH_QUERY_KEY } from '@/hooks/useAuth';
import {
  activateAdminPlayer,
  createAdminPlayer,
  fetchAdminActivity,
  fetchAdminDashboard,
  fetchAdminEffectiveSettings,
  fetchAdminGameActivity,
  fetchAdminPlayerActivity,
  fetchAdminPlayerDetail,
  fetchAdminPlayerGameHistory,
  fetchAdminPlayers,
  fetchAdminProfile,
  resetAdminPlayerPassword,
  revokeAdminPlayerSessions,
  suspendAdminPlayer,
  updateAdminPlayerProfile,
  updateOwnAdminProfile,
} from '@/services/admin.service';

export function useAdminDashboardQuery() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: fetchAdminDashboard,
  });
}

export function useAdminPlayersQuery(query: Partial<ListAdminPlayersQuery>) {
  return useQuery({
    queryKey: ['admin', 'players', query],
    queryFn: () => fetchAdminPlayers(query),
  });
}

export function useAdminPlayerDetailQuery(playerId: string) {
  return useQuery({
    queryKey: ['admin', 'players', playerId],
    queryFn: () => fetchAdminPlayerDetail(playerId),
    enabled: Boolean(playerId),
  });
}

export function useAdminPlayerActivityQuery(
  playerId: string,
  query: Partial<PaginationQuery>,
) {
  return useQuery({
    queryKey: ['admin', 'players', playerId, 'activity', query],
    queryFn: () => fetchAdminPlayerActivity(playerId, query),
    enabled: Boolean(playerId),
  });
}

export function useCreateAdminPlayerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePlayerInput) => createAdminPlayer(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });
}

export function useUpdateAdminPlayerProfileMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdatePlayerProfileInput) =>
      updateAdminPlayerProfile(playerId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });
}

export function useSuspendAdminPlayerMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => suspendAdminPlayer(playerId, reason),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });
}

export function useActivateAdminPlayerMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => activateAdminPlayer(playerId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });
}

export function useResetAdminPlayerPasswordMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ResetPlayerPasswordInput) =>
      resetAdminPlayerPassword(playerId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'players', playerId] });
      await qc.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });
}

export function useRevokeAdminPlayerSessionsMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => revokeAdminPlayerSessions(playerId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'players', playerId] });
      await qc.invalidateQueries({ queryKey: ['admin', 'activity'] });
    },
  });
}

export function useAdminProfileQuery() {
  return useQuery({
    queryKey: ['admin', 'profile'],
    queryFn: fetchAdminProfile,
  });
}

export function useUpdateOwnAdminProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateOwnAdminProfileInput) => updateOwnAdminProfile(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'profile'] });
      await qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await qc.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}

export function useAdminActivityQuery(query: Partial<ListAdminActivityQuery>) {
  return useQuery({
    queryKey: ['admin', 'activity', query],
    queryFn: () => fetchAdminActivity(query),
  });
}

export function useAdminEffectiveSettingsQuery() {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: fetchAdminEffectiveSettings,
  });
}

export function useAdminGameActivityQuery() {
  return useQuery({
    queryKey: ['admin', 'game-activity'],
    queryFn: fetchAdminGameActivity,
  });
}

export function useAdminPlayerGameHistoryQuery(
  playerId: string,
  query: Partial<PaginationQuery>,
) {
  return useQuery({
    queryKey: ['admin', 'players', playerId, 'game-history', query],
    queryFn: () => fetchAdminPlayerGameHistory(playerId, query),
    enabled: Boolean(playerId),
  });
}
