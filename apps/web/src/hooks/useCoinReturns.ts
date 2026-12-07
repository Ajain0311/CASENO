import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ApproveCoinReturnInput,
  CancelCoinReturnInput,
  CreateCoinReturnInput,
  ListCoinReturnsQuery,
  RejectCoinReturnInput,
} from '@caseno/validation';
import {
  approveAdminCoinReturn,
  cancelPlayerCoinReturn,
  deleteUnclaimedStagedAttachment,
  fetchAdminCoinReturnDetail,
  fetchAdminCoinReturnOverview,
  fetchAdminCoinReturns,
  fetchPlayerCoinReturnDetail,
  fetchPlayerCoinReturnOverview,
  fetchPlayerCoinReturns,
  fetchSuperAdminCoinReturnDetail,
  fetchSuperAdminCoinReturnOverview,
  fetchSuperAdminCoinReturns,
  rejectAdminCoinReturn,
  runSuperAdminReturnCleanup,
  submitPlayerCoinReturn,
} from '@/services/coin-returns.service';

// --- Player ---
export function usePlayerCoinReturnOverviewQuery() {
  return useQuery({
    queryKey: ['player', 'coin-returns', 'overview'],
    queryFn: fetchPlayerCoinReturnOverview,
  });
}

export function usePlayerCoinReturnsQuery(query: Partial<ListCoinReturnsQuery>) {
  return useQuery({
    queryKey: ['player', 'coin-returns', 'list', query],
    queryFn: () => fetchPlayerCoinReturns(query),
  });
}

export function usePlayerCoinReturnDetailQuery(id: string | undefined) {
  return useQuery({
    queryKey: ['player', 'coin-returns', 'detail', id],
    queryFn: () => fetchPlayerCoinReturnDetail(id!),
    enabled: Boolean(id),
  });
}

export function useSubmitPlayerCoinReturnMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCoinReturnInput) => submitPlayerCoinReturn(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['player', 'coin-returns'] });
      void qc.invalidateQueries({ queryKey: ['player', 'wallet'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useCancelPlayerCoinReturnMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; input: CancelCoinReturnInput }) =>
      cancelPlayerCoinReturn(params.id, params.input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['player', 'coin-returns'] });
      void qc.invalidateQueries({ queryKey: ['player', 'wallet'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useDeleteUnclaimedAttachmentMutation() {
  return useMutation({
    mutationFn: (attachmentId: string) => deleteUnclaimedStagedAttachment(attachmentId),
  });
}

// --- Admin ---
export function useAdminCoinReturnOverviewQuery() {
  return useQuery({
    queryKey: ['admin', 'coin-returns', 'overview'],
    queryFn: fetchAdminCoinReturnOverview,
  });
}

export function useAdminCoinReturnsQuery(query: Partial<ListCoinReturnsQuery>) {
  return useQuery({
    queryKey: ['admin', 'coin-returns', 'list', query],
    queryFn: () => fetchAdminCoinReturns(query),
  });
}

export function useAdminCoinReturnDetailQuery(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'coin-returns', 'detail', id],
    queryFn: () => fetchAdminCoinReturnDetail(id!),
    enabled: Boolean(id),
  });
}

export function useApproveAdminCoinReturnMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; input: ApproveCoinReturnInput }) =>
      approveAdminCoinReturn(params.id, params.input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'coin-returns'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'coins'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useRejectAdminCoinReturnMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; input: RejectCoinReturnInput }) =>
      rejectAdminCoinReturn(params.id, params.input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'coin-returns'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'coins'] });
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

// --- Super Admin ---
export function useSuperAdminCoinReturnOverviewQuery() {
  return useQuery({
    queryKey: ['super-admin', 'coin-returns', 'overview'],
    queryFn: fetchSuperAdminCoinReturnOverview,
  });
}

export function useSuperAdminCoinReturnsQuery(query: Partial<ListCoinReturnsQuery>) {
  return useQuery({
    queryKey: ['super-admin', 'coin-returns', 'list', query],
    queryFn: () => fetchSuperAdminCoinReturns(query),
  });
}

export function useSuperAdminCoinReturnDetailQuery(id: string | undefined) {
  return useQuery({
    queryKey: ['super-admin', 'coin-returns', 'detail', id],
    queryFn: () => fetchSuperAdminCoinReturnDetail(id!),
    enabled: Boolean(id),
  });
}

export function useRunSuperAdminReturnCleanupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runSuperAdminReturnCleanup,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['super-admin', 'coin-returns'] });
    },
  });
}
