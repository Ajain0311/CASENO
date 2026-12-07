import type {
  AdminCoinOverviewDto,
  CoinIssuanceRecordDto,
  CoinReconciliationRunDto,
  CoinTransactionDetailDto,
  CoinTransactionDto,
  CoinWalletDto,
  PaginationMeta,
  PlayerWalletOverviewDto,
  SuperAdminCoinOverviewDto,
} from '@caseno/shared';
import type {
  AllocateCoinsInput,
  CompensatingAdjustmentInput,
  IssueCoinsInput,
  ListCoinTransactionsQuery,
  ListCoinWalletsQuery,
  PaginationQuery,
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

export function formatCoinAmount(decimalString: string): string {
  const negative = decimalString.startsWith('-');
  const digits = negative ? decimalString.slice(1) : decimalString;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return negative ? `-${grouped}` : grouped;
}

// --- Super Admin ---
export function fetchSuperAdminCoinOverview(): Promise<SuperAdminCoinOverviewDto> {
  return apiRequest<SuperAdminCoinOverviewDto>('/super-admin/coins/overview');
}

export async function fetchSuperAdminWallets(
  query: Partial<ListCoinWalletsQuery>,
): Promise<{ items: CoinWalletDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinWalletDto[] }>(
    `/super-admin/coins/wallets${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function backfillCoinWallets(): Promise<{ provisionedCount: number }> {
  return apiRequest<{ provisionedCount: number }>(
    '/super-admin/coins/wallets/backfill',
    { method: 'POST' },
  );
}

export async function fetchCoinIssuances(
  query: Partial<PaginationQuery>,
): Promise<{ items: CoinIssuanceRecordDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinIssuanceRecordDto[] }>(
    `/super-admin/coins/issuances${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function issueDemonstrationCoins(
  input: IssueCoinsInput,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>('/super-admin/coins/issue', {
    method: 'POST',
    body: input,
  });
}

export function allocateSuperAdminCoins(
  input: AllocateCoinsInput,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>('/super-admin/coins/allocate', {
    method: 'POST',
    body: input,
  });
}

export async function fetchSuperAdminCoinTransactions(
  query: Partial<ListCoinTransactionsQuery>,
): Promise<{ items: CoinTransactionDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinTransactionDto[] }>(
    `/super-admin/coins/transactions${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchSuperAdminCoinTransactionDetail(
  id: string,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>(
    `/super-admin/coins/transactions/${encodeURIComponent(id)}`,
  );
}

export function submitCompensatingAdjustment(
  input: CompensatingAdjustmentInput,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>(
    '/super-admin/coins/compensating-adjustments',
    { method: 'POST', body: input },
  );
}

export async function fetchReconciliationRuns(
  query: Partial<PaginationQuery>,
): Promise<{ items: CoinReconciliationRunDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinReconciliationRunDto[] }>(
    `/super-admin/coins/reconciliation/runs${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function runCoinReconciliationNow(): Promise<CoinReconciliationRunDto> {
  return apiRequest<CoinReconciliationRunDto>(
    '/super-admin/coins/reconciliation/run',
    { method: 'POST' },
  );
}

// --- Admin ---
export function fetchAdminCoinOverview(): Promise<AdminCoinOverviewDto> {
  return apiRequest<AdminCoinOverviewDto>('/admin/coins/overview');
}

export async function fetchAdminPlayerWallets(
  query: Partial<ListCoinWalletsQuery>,
): Promise<{ items: CoinWalletDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinWalletDto[] }>(
    `/admin/coins/wallets${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function allocateAdminCoinsToPlayer(
  input: AllocateCoinsInput,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>('/admin/coins/allocate', {
    method: 'POST',
    body: input,
  });
}

export async function fetchAdminCoinTransactions(
  query: Partial<ListCoinTransactionsQuery>,
): Promise<{ items: CoinTransactionDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinTransactionDto[] }>(
    `/admin/coins/transactions${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchAdminCoinTransactionDetail(
  id: string,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>(
    `/admin/coins/transactions/${encodeURIComponent(id)}`,
  );
}

// --- Player (Read-Only) ---
export function fetchPlayerWalletOverview(): Promise<PlayerWalletOverviewDto> {
  return apiRequest<PlayerWalletOverviewDto>('/player/wallet');
}

export async function fetchPlayerTransactions(
  query: Partial<ListCoinTransactionsQuery>,
): Promise<{ items: CoinTransactionDto[]; pagination?: PaginationMeta }> {
  const { data, meta } = await apiRequestWithMeta<{ items: CoinTransactionDto[] }>(
    `/player/wallet/transactions${toQueryString(query)}`,
  );
  return { items: data.items, pagination: meta.pagination };
}

export function fetchPlayerTransactionDetail(
  id: string,
): Promise<CoinTransactionDetailDto> {
  return apiRequest<CoinTransactionDetailDto>(
    `/player/wallet/transactions/${encodeURIComponent(id)}`,
  );
}
