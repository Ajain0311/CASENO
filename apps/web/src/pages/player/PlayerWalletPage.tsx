import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { VirtualCoinIcon } from '@/components/gaming/CasenoGamingComponents';
import { Link } from 'react-router-dom';
import type { ListCoinTransactionsQuery } from '@caseno/validation';
import { TransactionDetailModal } from '@/components/coins/TransactionDetailModal';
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
  usePlayerTransactionsQuery,
  usePlayerTxDetailQuery,
  usePlayerWalletOverviewQuery,
} from '@/hooks/useCoins';
import { ApiClientError } from '@/services/api-client';
import { useBalanceVisibility } from '@/lib/balance-visibility';
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerWalletPage() {
  const [txFilters, setTxFilters] = useState<Partial<ListCoinTransactionsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [refSearch, setRefSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const walletQuery = usePlayerWalletOverviewQuery();
  const txQuery = usePlayerTransactionsQuery(txFilters);
  const txDetailQuery = usePlayerTxDetailQuery(selectedTxId);
  const [hideBalance, setHideBalance] = useBalanceVisibility();

  const symbol = walletQuery.data?.policy.coinSymbol ?? 'VC';

  const applyTxFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setTxFilters((p) => ({
      ...p,
      page: 1,
      referenceCode: refSearch.trim() || undefined,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
            My Virtual Coin Wallet
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Your virtual coin balance and complete transaction history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setHideBalance(!hideBalance)}
            aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
          >
            {hideBalance ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {hideBalance ? 'Show Balance' : 'Hide Balance'}
          </Button>
          <Button asChild size="sm">
            <Link to="/player/coin-returns/new">
              <RotateCcw className="h-3.5 w-3.5" />
              Request Coin Return
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/player/coin-returns">View Return Requests</Link>
          </Button>
        </div>
      </div>

      {walletQuery.isLoading ? (
        <LoadingState message="Loading your virtual wallet..." />
      ) : walletQuery.isError || !walletQuery.data ? (
        <ErrorState
          title="Wallet Unavailable"
          message={
            walletQuery.error instanceof ApiClientError
              ? walletQuery.error.message
              : 'Unable to load wallet.'
          }
          onRetry={() => void walletQuery.refetch()}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <VirtualCoinIcon className="h-5 w-5" />
                  Available {walletQuery.data.policy.coinDisplayName}
                </CardDescription>
                <CardTitle className="font-mono text-2xl tabular-nums">
                  {hideBalance ? '••••••' : `${formatCoinAmount(walletQuery.data.wallet.availableBalance)} ${symbol}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Spendable non-monetary balance
              </CardContent>
            </Card>

            {walletQuery.data.policy.showReservedBreakdown && (
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Reserved in Pending Returns</CardDescription>
                  <CardTitle className="font-mono text-2xl">
                    {hideBalance
                      ? '••••••'
                      : `${formatCoinAmount(walletQuery.data.wallet.reservedBalance)} ${symbol}`}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-[var(--text-secondary)]">
                  Total posted:{' '}
                  {hideBalance
                    ? '••••••'
                    : `${formatCoinAmount(walletQuery.data.wallet.balance)} ${symbol}`}
                </CardContent>
              </Card>
            )}

            {walletQuery.data.policy.showReceivedAndReturnedTotals && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1">
                      <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--status-success)]" />
                      Points Received
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl">
                      {formatCoinAmount(walletQuery.data.summary.totalReceived)} {symbol}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-[var(--text-secondary)]">
                    Cumulative verified credits
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1">
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--player-accent-electric)]" />
                      Points Returned
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl">
                      {formatCoinAmount(walletQuery.data.summary.totalReturned)} {symbol}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-[var(--text-secondary)]">
                    Parent:{' '}
                    {walletQuery.data.parentAdmin
                      ? `@${walletQuery.data.parentAdmin.username}`
                      : 'Assigned Admin'}
                  </CardContent>
                </Card>
              </>
            )}
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            {walletQuery.data.policy.nonMonetaryNotice}
          </p>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div>
            <CardTitle>Complete Transaction History</CardTitle>
            <CardDescription>
              All authorized virtual point debits and credits involving your wallet.
            </CardDescription>
          </div>
          <form
            onSubmit={applyTxFilters}
            className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
          >
            <Input
              value={refSearch}
              onChange={(e) => setRefSearch(e.target.value)}
              placeholder="Reference (TXN-... / RTN-...)..."
            />
            <Select
              aria-label="Transaction type filter"
              value={txFilters.transactionType ?? ''}
              onChange={(e) =>
                setTxFilters((p) => ({
                  ...p,
                  page: 1,
                  transactionType: (e.target.value ||
                    undefined) as ListCoinTransactionsQuery['transactionType'],
                }))
              }
            >
              <option value="">All Types</option>
              <option value="ADMIN_ALLOCATION">Admin Allocation</option>
              <option value="COIN_RETURN">Coin Return</option>
              <option value="COMPENSATING_ADJUSTMENT">Compensating Adjustment</option>
            </Select>
            <Input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline">
              Apply Filters
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {txQuery.isLoading ? (
            <LoadingState message="Loading transaction history..." />
          ) : txQuery.isError || !txQuery.data ? (
            <ErrorState
              title="Transactions Unavailable"
              message={
                txQuery.error instanceof ApiClientError
                  ? txQuery.error.message
                  : 'Unable to load transaction history.'
              }
              onRetry={() => void txQuery.refetch()}
            />
          ) : txQuery.data.items.length === 0 ? (
            <EmptyState
              title="No matching transactions"
              description="Virtual coin allocations and coin return settlements will appear here."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Direction</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Timestamp</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {txQuery.data.items.map((tx) => {
                    const isCredit = tx.destinationAccountType === 'PLAYER';
                    return (
                      <TableRow key={tx.id}>
                        <TableCell className="font-mono text-xs font-medium">
                          {tx.referenceCode}
                        </TableCell>
                        <TableCell>
                          <Badge variant={isCredit ? 'success' : 'neutral'}>
                            {isCredit ? 'CREDIT (+)' : 'DEBIT (-)'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {tx.transactionType.replace(/_/g, ' ')}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-semibold">
                          {isCredit ? '+' : '-'}
                          {formatCoinAmount(tx.amount)} {symbol}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={tx.status === 'COMPLETED' ? 'success' : 'danger'}
                          >
                            {tx.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-secondary)]">
                          {new Date(tx.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedTxId(tx.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {txQuery.data.pagination && (
                <Pagination
                  pagination={txQuery.data.pagination}
                  onPageChange={(page) => setTxFilters((p) => ({ ...p, page }))}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionDetailModal
        open={Boolean(selectedTxId)}
        onOpenChange={(open) => {
          if (!open) setSelectedTxId(null);
        }}
        transaction={txDetailQuery.data}
        isLoading={txDetailQuery.isLoading}
        isError={txDetailQuery.isError}
        coinSymbol={symbol}
      />
    </div>
  );
}
