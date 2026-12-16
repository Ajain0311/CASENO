import { useState } from 'react';
import { ArrowUpRight, Eye, Plus } from 'lucide-react';
import { VirtualCoinIcon } from '@/components/gaming/CasenoGamingComponents';
import { useBalanceVisibility } from '@/lib/balance-visibility';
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
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/form-controls';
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
  usePlayerCoinReturnOverviewQuery,
  usePlayerCoinReturnsQuery,
} from '@/hooks/useCoinReturns';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerCoinReturnsPage() {
  const [filters, setFilters] = useState<Partial<ListCoinReturnsQuery>>({
    page: 1,
    pageSize: 15,
  });
  const [searchInput, setSearchInput] = useState('');

  const overviewQuery = usePlayerCoinReturnOverviewQuery();
  const listQuery = usePlayerCoinReturnsQuery(filters);
  const [balanceHidden] = useBalanceVisibility();
  const symbol = overviewQuery.data?.policy.coinSymbol ?? 'VC';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight">My Coin Return Requests</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Return non-monetary virtual coins to your verified administrator.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/player/coin-returns/new">
            <Plus className="h-4 w-4" />
            New Coin Return
          </Link>
        </Button>
      </div>

      {overviewQuery.isLoading ? (
        <LoadingState message="Loading wallet & return policy..." />
      ) : overviewQuery.isError || !overviewQuery.data ? (
        <ErrorState
          title="Coin Returns Unavailable"
          message={
            overviewQuery.error instanceof ApiClientError
              ? overviewQuery.error.message
              : 'Unable to load coin return overview.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <VirtualCoinIcon className="h-4 w-4" />
                Available Balance
              </CardDescription>
              <CardTitle className="font-mono text-2xl tabular-nums">
                {balanceHidden ? '••••••' : `${formatCoinAmount(overviewQuery.data.wallet.availableBalance)} ${symbol}`}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Total posted: {balanceHidden ? '••••••' : `${formatCoinAmount(overviewQuery.data.wallet.balance)} ${symbol}`}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Reserved in Pending Returns</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {balanceHidden
                  ? '••••••'
                  : `${formatCoinAmount(overviewQuery.data.wallet.reservedBalance)} ${symbol}`}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Active pending requests: {overviewQuery.data.activePendingCount} /{' '}
              {overviewQuery.data.policy.maxPendingPerPlayer}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Assigned Parent Admin</CardDescription>
              <CardTitle className="text-base">
                {overviewQuery.data.parentAdmin.displayName}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              @{overviewQuery.data.parentAdmin.username} (Verified hierarchy)
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Processing Mode & Daily Remaining</CardDescription>
              <CardTitle className="text-sm font-medium">
                {overviewQuery.data.policy.processingMode === 'MANUAL_APPROVAL'
                  ? 'Manual Parent Approval'
                  : 'Automatic Processing'}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Daily remaining:{' '}
              {formatCoinAmount(overviewQuery.data.dailyRemainingReturn)} {symbol}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <CardTitle>Return Request History</CardTitle>
              <CardDescription>
                Track approval status, expiration times, and settled ledger references.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Select
                aria-label="Filter by status"
                value={filters.status ?? ''}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    page: 1,
                    status: (e.target.value || undefined) as ListCoinReturnsQuery['status'],
                  }))
                }
              >
                <option value="">All statuses</option>
                <option value="PENDING">Pending</option>
                <option value="COMPLETED">Completed</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="EXPIRED">Expired</option>
              </Select>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFilters((p) => ({
                    ...p,
                    page: 1,
                    search: searchInput.trim() || undefined,
                  }));
                }}
                className="flex gap-2"
              >
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Reference..."
                />
                <Button type="submit" size="sm" variant="outline">
                  Filter
                </Button>
              </form>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {listQuery.isLoading ? (
            <LoadingState message="Loading return history..." />
          ) : listQuery.isError || !listQuery.data ? (
            <ErrorState
              title="History Unavailable"
              message={
                listQuery.error instanceof ApiClientError
                  ? listQuery.error.message
                  : 'Failed to load coin return requests.'
              }
              onRetry={() => void listQuery.refetch()}
            />
          ) : listQuery.data.items.length === 0 ? (
            <EmptyState
              title="No coin return requests yet"
              description="Submit a virtual coin return request when you want to return unused points to your parent administrator."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Parent Admin</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Settlement Ref</TableHead>
                    <TableHead className="text-right">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listQuery.data.items.map((reqItem) => (
                    <TableRow key={reqItem.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {reqItem.referenceCode}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatCoinAmount(reqItem.amount)} {symbol}
                      </TableCell>
                      <TableCell className="text-xs">
                        {reqItem.parentAdminDisplayName}
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">
                          {reqItem.processingMode === 'MANUAL_APPROVAL'
                            ? 'Manual'
                            : 'Auto'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <ReturnStatusBadge status={reqItem.status} />
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(reqItem.submittedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                        {reqItem.settlementTransactionRef ?? '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link to={`/player/coin-returns/${reqItem.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                            View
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
