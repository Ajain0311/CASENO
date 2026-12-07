import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateAdminInput,
  CreateGameCatalogInput,
  ListAdminsQuery,
  ListAuditLogsQuery,
  ListPlayersQuery,
  ResetAdminPasswordInput,
  UpdateAdminProfileInput,
  UpdateBusinessSettingInput,
  UpdateGameCatalogInput,
} from '@caseno/validation';
import {
  activateAdmin,
  activatePlayer,
  createAdmin,
  createGameCatalog,
  fetchAdminDetail,
  fetchAdmins,
  fetchAuditLogDetail,
  fetchAuditLogs,
  fetchBusinessSettings,
  fetchGameCatalog,
  fetchGlobalPlayerDetail,
  fetchGlobalPlayers,
  fetchSettingHistory,
  fetchSuperAdminDashboard,
  fetchSuperAdminSecurityOverview,
  reorderGames,
  resetAdminPassword,
  resetBusinessSetting,
  revokeAdminSessions,
  revokePlayerSessions,
  suspendAdmin,
  suspendPlayer,
  toggleGameCatalogEnabled,
  updateAdminProfile,
  updateBusinessSetting,
  updateGameCatalog,
} from '@/services/super-admin.service';

export function useSuperAdminDashboardQuery() {
  return useQuery({
    queryKey: ['super-admin', 'dashboard'],
    queryFn: fetchSuperAdminDashboard,
  });
}

export function useAdminsQuery(query: Partial<ListAdminsQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'admins', query],
    queryFn: () => fetchAdmins(query),
  });
}

export function useAdminDetailQuery(adminId: string) {
  return useQuery({
    queryKey: ['super-admin', 'admins', adminId],
    queryFn: () => fetchAdminDetail(adminId),
    enabled: Boolean(adminId),
  });
}

export function useCreateAdminMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAdminInput) => createAdmin(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'admins'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useUpdateAdminProfileMutation(adminId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateAdminProfileInput) => updateAdminProfile(adminId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'admins'] });
    },
  });
}

export function useSuspendAdminMutation(adminId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => suspendAdmin(adminId, reason),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'admins'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useActivateAdminMutation(adminId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => activateAdmin(adminId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'admins'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useResetAdminPasswordMutation(adminId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ResetAdminPasswordInput) => resetAdminPassword(adminId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'admins', adminId] });
    },
  });
}

export function useRevokeAdminSessionsMutation(adminId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => revokeAdminSessions(adminId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'admins', adminId] });
    },
  });
}

export function useGlobalPlayersQuery(query: Partial<ListPlayersQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'players', query],
    queryFn: () => fetchGlobalPlayers(query),
  });
}

export function useGlobalPlayerDetailQuery(playerId: string) {
  return useQuery({
    queryKey: ['super-admin', 'players', playerId],
    queryFn: () => fetchGlobalPlayerDetail(playerId),
    enabled: Boolean(playerId),
  });
}

export function useSuspendPlayerMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => suspendPlayer(playerId, reason),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useActivatePlayerMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => activatePlayer(playerId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'players'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useRevokePlayerSessionsMutation(playerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => revokePlayerSessions(playerId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'players', playerId] });
    },
  });
}

export function useBusinessSettingsQuery() {
  return useQuery({
    queryKey: ['super-admin', 'settings'],
    queryFn: fetchBusinessSettings,
  });
}

export function useSettingHistoryQuery(key: string | null) {
  return useQuery({
    queryKey: ['super-admin', 'settings', key, 'history'],
    queryFn: () => fetchSettingHistory(key!),
    enabled: Boolean(key),
  });
}

export function useUpdateBusinessSettingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: UpdateBusinessSettingInput }) =>
      updateBusinessSetting(key, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'settings'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useResetBusinessSettingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => resetBusinessSetting(key),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'settings'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useGameCatalogQuery() {
  return useQuery({
    queryKey: ['super-admin', 'games'],
    queryFn: fetchGameCatalog,
  });
}

export function useCreateGameCatalogMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGameCatalogInput) => createGameCatalog(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'games'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useUpdateGameCatalogMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ gameId, input }: { gameId: string; input: UpdateGameCatalogInput }) =>
      updateGameCatalog(gameId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'games'] });
    },
  });
}

export function useToggleGameEnabledMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ gameId, enabled }: { gameId: string; enabled: boolean }) =>
      toggleGameCatalogEnabled(gameId, enabled),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'games'] });
      await qc.invalidateQueries({ queryKey: ['super-admin', 'dashboard'] });
    },
  });
}

export function useReorderGamesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) => reorderGames(orderedIds),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'games'] });
    },
  });
}

export function useAuditLogsQuery(query: Partial<ListAuditLogsQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'audit-logs', query],
    queryFn: () => fetchAuditLogs(query),
  });
}

export function useAuditLogDetailQuery(auditId: string | null) {
  return useQuery({
    queryKey: ['super-admin', 'audit-logs', auditId],
    queryFn: () => fetchAuditLogDetail(auditId!),
    enabled: Boolean(auditId),
  });
}

export function useSuperAdminSecurityQuery() {
  return useQuery({
    queryKey: ['super-admin', 'security'],
    queryFn: fetchSuperAdminSecurityOverview,
  });
}
