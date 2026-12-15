import { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Eye, Paperclip, Search } from 'lucide-react';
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
  useAdminCoinReturnOverviewQuery,
  useAdminCoinReturnsQuery,
} from '@/hooks/useCoinReturns';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

export function AdminCoinReturnsPage() {
  const [filters, setFilters] = useState<Partial<ListCoinReturnsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [searchInput, setSearchInput] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const overviewQuery = useAdminCoinReturnOverviewQuery();
  const listQuery = useAdminCoinReturnsQuery(filters);
  const symbol = overviewQuery.data?.policy.coinSymbol ?? 'VC';

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim() || undefined,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">Player Coin Returns</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Review and settle non-monetary virtual coin return requests submitted by your assigned Players.
        </p>
      </div>

      {overviewQuery.isLoading ? (
        <LoadingState message="Loading Coin Return summary..." />
      ) : overviewQuery.isError || !overviewQuery.data ? (
        <ErrorState
          title="Overview Unavailable"
          message={
            overviewQuery.error instanceof ApiClientError
              ? overviewQuery.error.message
              : 'Unable to load Admin coin returns overview.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Pending Review</CardDescription>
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
              <CardDescription>Cancelled / Expired</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {overviewQuery.data.counts.cancelled + overviewQuery.data.counts.expired}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Your Wallet Balance</CardDescription>
              <CardTitle className="font-mono text-xl">
                {formatCoinAmount(overviewQuery.data.ownWallet.balance)} {symbol}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Assigned Player Return Queue</CardTitle>
          <CardDescription>
            Strictly scoped to Players verified under your hierarchy. Amounts and recipients cannot be altered.
          </CardDescription>
          <form
            onSubmit={applyFilters}
            className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
          >
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Ref or Player username..."
            />
            <Select
              aria-label="Status filter"
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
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
              Apply Filters
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {listQuery.isLoading ? (
            <LoadingState message="Loading Player return requests..." />
          ) : listQuery.isError || !listQuery.data ? (
            <ErrorState
              title="Queue Unavailable"
              message={
                listQuery.error instanceof ApiClientError
                  ? listQuery.error.message
                  : 'Unable to load coin return requests.'
              }
              onRetry={() => void listQuery.refetch()}
            />
          ) : listQuery.data.items.length === 0 ? (
            <EmptyState
              title="No matching coin return requests"
              description="Submitted Player coin return requests matching these filters will appear here."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Player</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Attachment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listQuery.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {item.referenceCode}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{item.playerDisplayName}</div>
                        <div className="text-[var(--text-secondary)]">
                          @{item.playerUsername}
                        </div>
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
                            Attached
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">None</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <ReturnStatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(item.submittedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/admin/coin-returns/${item.id}`}>
                            {item.status === 'PENDING' ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Review
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </>
                            )}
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
