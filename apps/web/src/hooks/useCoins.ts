import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AllocateCoinsInput,
  CompensatingAdjustmentInput,
  IssueCoinsInput,
  ListCoinTransactionsQuery,
  ListCoinWalletsQuery,
  PaginationQuery,
} from '@caseno/validation';
import {
  allocateAdminCoinsToPlayer,
  allocateSuperAdminCoins,
  backfillCoinWallets,
  fetchAdminCoinOverview,
  fetchAdminCoinTransactionDetail,
  fetchAdminCoinTransactions,
  fetchAdminPlayerWallets,
  fetchCoinIssuances,
  fetchPlayerTransactionDetail,
  fetchPlayerTransactions,
  fetchPlayerWalletOverview,
  fetchReconciliationRuns,
  fetchSuperAdminCoinOverview,
  fetchSuperAdminCoinTransactionDetail,
  fetchSuperAdminCoinTransactions,
  fetchSuperAdminWallets,
  issueDemonstrationCoins,
  runCoinReconciliationNow,
  submitCompensatingAdjustment,
} from '@/services/coins.service';

// --- Super Admin ---
export function useSuperAdminCoinOverviewQuery() {
  return useQuery({
    queryKey: ['super-admin', 'coins', 'overview'],
    queryFn: fetchSuperAdminCoinOverview,
  });
}

export function useSuperAdminWalletsQuery(query: Partial<ListCoinWalletsQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'coins', 'wallets', query],
    queryFn: () => fetchSuperAdminWallets(query),
  });
}

export function useCoinIssuancesQuery(query: Partial<PaginationQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'coins', 'issuances', query],
    queryFn: () => fetchCoinIssuances(query),
  });
}

export function useSuperAdminCoinTransactionsQuery(
  query: Partial<ListCoinTransactionsQuery>,
) {
  return useQuery({
    queryKey: ['super-admin', 'coins', 'transactions', query],
    queryFn: () => fetchSuperAdminCoinTransactions(query),
  });
}

export function useSuperAdminCoinTxDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['super-admin', 'coins', 'transactions', id],
    queryFn: () => fetchSuperAdminCoinTransactionDetail(id!),
    enabled: Boolean(id),
  });
}

export function useReconciliationRunsQuery(query: Partial<PaginationQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'coins', 'reconciliation', query],
    queryFn: () => fetchReconciliationRuns(query),
  });
}

export function useIssueCoinsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: IssueCoinsInput) => issueDemonstrationCoins(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'coins'] });
    },
  });
}

export function useAllocateSuperAdminCoinsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AllocateCoinsInput) => allocateSuperAdminCoins(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'coins'] });
    },
  });
}

export function useBackfillWalletsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: backfillCoinWallets,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'coins'] });
    },
  });
}

export function useRunReconciliationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runCoinReconciliationNow,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'coins'] });
    },
  });
}

export function useCompensatingAdjustmentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CompensatingAdjustmentInput) =>
      submitCompensatingAdjustment(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['super-admin', 'coins'] });
    },
  });
}

// --- Admin ---
export function useAdminCoinOverviewQuery() {
  return useQuery({
    queryKey: ['admin', 'coins', 'overview'],
    queryFn: fetchAdminCoinOverview,
  });
}

export function useAdminPlayerWalletsQuery(query: Partial<ListCoinWalletsQuery>) {
  return useQuery({
    queryKey: ['admin', 'coins', 'wallets', query],
    queryFn: () => fetchAdminPlayerWallets(query),
  });
}

export function useAdminCoinTransactionsQuery(
  query: Partial<ListCoinTransactionsQuery>,
) {
  return useQuery({
    queryKey: ['admin', 'coins', 'transactions', query],
    queryFn: () => fetchAdminCoinTransactions(query),
  });
}

export function useAdminCoinTxDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['admin', 'coins', 'transactions', id],
    queryFn: () => fetchAdminCoinTransactionDetail(id!),
    enabled: Boolean(id),
  });
}

export function useAllocateAdminCoinsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AllocateCoinsInput) => allocateAdminCoinsToPlayer(input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'coins'] });
    },
  });
}

// --- Player (Read-Only) ---
export function usePlayerWalletOverviewQuery() {
  return useQuery({
    queryKey: ['player', 'wallet', 'overview'],
    queryFn: fetchPlayerWalletOverview,
  });
}

export function usePlayerTransactionsQuery(
  query: Partial<ListCoinTransactionsQuery>,
) {
  return useQuery({
    queryKey: ['player', 'wallet', 'transactions', query],
    queryFn: () => fetchPlayerTransactions(query),
  });
}

export function usePlayerTxDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['player', 'wallet', 'transactions', id],
    queryFn: () => fetchPlayerTransactionDetail(id!),
    enabled: Boolean(id),
  });
}
