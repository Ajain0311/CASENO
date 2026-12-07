import { useState } from 'react';
import { ArrowUpRight, Eye, Paperclip, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ListCoinReturnsQuery } from '@caseno/validation';
import { ReturnStatusBadge } from '@/components/coin-returns/ReturnStatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select } from '@/components/ui/form-controls';
import { Pagination } from '@/components/ui/pagination';
import { Input } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useRunSuperAdminReturnCleanupMutation,
  useSuperAdminCoinReturnOverviewQuery,
  useSuperAdminCoinReturnsQuery,
} from '@/hooks/useCoinReturns';
import { useAdminsQuery, useGlobalPlayersQuery } from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function SuperAdminCoinReturnsPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [filters, setFilters] = useState<Partial<ListCoinReturnsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [searchInput, setSearchInput] = useState('');
  const [txRefInput, setTxRefInput] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const overviewQuery = useSuperAdminCoinReturnOverviewQuery();
  const listQuery = useSuperAdminCoinReturnsQuery(filters);
  const adminsQuery = useAdminsQuery({ page: 1, pageSize: 100 });
  const playersQuery = useGlobalPlayersQuery({ page: 1, pageSize: 100 });
  const cleanupMutation = useRunSuperAdminReturnCleanupMutation();

  const symbol = overviewQuery.data?.policy.coinSymbol ?? 'VC';

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim() || undefined,
      transactionRef: txRefInput.trim() || undefined,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
    }));
  };

  const handleCleanup = async () => {
    try {
      const res = await cleanupMutation.mutateAsync();
      pushToast({
        title: 'Maintenance Sweep Completed',
        description: `Expired ${res.expiredReturnRequests} pending request(s), cleaned ${res.cleanedAttachments} unclaimed attachment(s).`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Maintenance Failed',
        description:
          err instanceof ApiClientError ? err.message : 'Unable to execute maintenance sweep.',
        variant: 'danger',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Platform Coin Return Monitoring
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Read-only platform-wide oversight and audit inspection for virtual coin return requests.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleCleanup()}
          disabled={cleanupMutation.isPending}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {cleanupMutation.isPending ? 'Sweeping...' : 'Run Expiration & Cleanup Sweep'}
        </Button>
      </div>

      {overviewQuery.isLoading ? (
        <LoadingState message="Loading return monitoring summary..." />
      ) : overviewQuery.isError || !overviewQuery.data ? (
        <ErrorState
          title="Overview Unavailable"
          message={
            overviewQuery.error instanceof ApiClientError
              ? overviewQuery.error.message
              : 'Unable to load Super Admin coin return overview.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Requests</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {overviewQuery.data.counts.total}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Pending</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {overviewQuery.data.counts.pending}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Completed</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {overviewQuery.data.counts.completed}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Rejected</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {overviewQuery.data.counts.rejected}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Cancelled & Expired</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {overviewQuery.data.counts.cancelled + overviewQuery.data.counts.expired}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>All Coin Return Requests</CardTitle>
          <CardDescription>
            Super Admin holds monitoring and audit access only; no unrestricted approval overrides exist.
          </CardDescription>
          <form
            onSubmit={applyFilters}
            className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Request reference or Player..."
            />
            <Input
              value={txRefInput}
              onChange={(e) => setTxRefInput(e.target.value)}
              placeholder="Settlement Tx reference (RTN-...)..."
            />
            <Select
              aria-label="Filter by Admin"
              value={filters.adminUserId ?? ''}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  page: 1,
                  adminUserId: e.target.value || undefined,
                }))
              }
            >
              <option value="">All Admins</option>
              {(adminsQuery.data?.items ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} (@{a.username})
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by Player"
              value={filters.playerUserId ?? ''}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  page: 1,
                  playerUserId: e.target.value || undefined,
                }))
              }
            >
              <option value="">All Players</option>
              {(playersQuery.data?.items ?? []).map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.displayName} (@{pl.username})
                </option>
              ))}
            </Select>
            <Select
              aria-label="Status filter"
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  page: 1,
                  status: (e.target.value || undefined) as ListCoinReturnsQuery['status'],
                }))
              }
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
            </Select>
            <Input
              type="date"
              aria-label="Date from"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              type="date"
              aria-label="Date to"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <Button type="submit" variant="outline">
              <Search className="h-3.5 w-3.5" />
              Search
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {listQuery.isLoading ? (
            <LoadingState message="Loading platform coin returns..." />
          ) : listQuery.isError || !listQuery.data ? (
            <ErrorState
              title="Listing Unavailable"
              message={
                listQuery.error instanceof ApiClientError
                  ? listQuery.error.message
                  : 'Unable to load coin return records.'
              }
              onRetry={() => void listQuery.refetch()}
            />
          ) : listQuery.data.items.length === 0 ? (
            <EmptyState
              title="No coin return requests recorded"
              description="Submitted coin return requests across the hierarchy will appear here."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Player</TableHead>
                    <TableHead>Parent Admin</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Attachment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Settlement Ref</TableHead>
                    <TableHead className="text-right">Audit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listQuery.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {item.referenceCode}
                      </TableCell>
                      <TableCell className="text-xs">
                        @{item.playerUsername}
                      </TableCell>
                      <TableCell className="text-xs">
                        @{item.parentAdminUsername}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {formatCoinAmount(item.amount)} {symbol}
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">
                          {item.processingMode === 'MANUAL_APPROVAL' ? 'Manual' : 'Auto'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {item.hasAttachment ? (
                          <span className="inline-flex items-center gap-1 text-[var(--accent-primary)]">
                            <Paperclip className="h-3.5 w-3.5" />
                            Yes
                          </span>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell>
                        <ReturnStatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                        {item.settlementTransactionRef ?? '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link to={`/super-admin/coin-returns/${item.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {listQuery.data.pagination && (
                <Pagination
                  pagination={listQuery.data.pagination}
                  onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
