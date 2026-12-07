import { useState } from 'react';
import { Coins, Eye } from 'lucide-react';
import type { ListCoinTransactionsQuery } from '@caseno/validation';
import { Link } from 'react-router-dom';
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
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerWalletPage() {
  const [txFilters, setTxFilters] = useState<Partial<ListCoinTransactionsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [refSearch, setRefSearch] = useState('');
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const walletQuery = usePlayerWalletOverviewQuery();
  const txQuery = usePlayerTransactionsQuery(txFilters);
  const txDetailQuery = usePlayerTxDetailQuery(selectedTxId);

  const symbol = walletQuery.data?.policy.coinSymbol ?? 'VC';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">My Virtual Coin Wallet</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Read-only view of your non-monetary virtual points and authorized ledger history.
        </p>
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
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <Coins className="h-4 w-4 text-[var(--accent-player)]" />
                Available {walletQuery.data.policy.coinDisplayName}
              </CardDescription>
              <CardTitle className="font-mono text-2xl">
                {formatCoinAmount(walletQuery.data.wallet.availableBalance)} {symbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              <p>{walletQuery.data.policy.nonMonetaryNotice}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Total Posted Balance</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {formatCoinAmount(walletQuery.data.wallet.balance)} {symbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              <p>
                Reserved in pending returns:{' '}
                <span className="font-mono font-medium">
                  {formatCoinAmount(walletQuery.data.wallet.reservedBalance)} {symbol}
                </span>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Return Virtual Coins</CardDescription>
              <CardTitle className="text-base">
                {walletQuery.data.parentAdmin
                  ? `${walletQuery.data.parentAdmin.displayName} (@${walletQuery.data.parentAdmin.username})`
                  : 'Verified Parent Admin'}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link to="/player/coin-returns/new">Request Coin Return</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/player/coin-returns">My Returns</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Transaction History</CardTitle>
              <CardDescription>
                All virtual point movements involving your wallet.
              </CardDescription>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setTxFilters((p) => ({
                  ...p,
                  page: 1,
                  referenceCode: refSearch.trim() || undefined,
                }));
              }}
              className="flex gap-2"
            >
              <Input
                value={refSearch}
                onChange={(e) => setRefSearch(e.target.value)}
                placeholder="Search reference..."
              />
              <Button type="submit" size="sm" variant="outline">
                Search
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          {txQuery.isLoading ? (
            <LoadingState message="Loading transaction history..." />
          ) : txQuery.isError ? (
            <ErrorState
              message="Unable to load transaction history."
              onRetry={() => void txQuery.refetch()}
            />
          ) : !txQuery.data || txQuery.data.items.length === 0 ? (
            <EmptyState
              title="No virtual coin transactions yet"
              description="Allocations from your administrator will appear here once issued."
            />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Inspect</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {txQuery.data.items.map((tx) => {
                    const isCredit =
                      tx.destinationWalletId === walletQuery.data?.wallet.id;
                    return (
                      <TableRow key={tx.id}>
                        <TableCell className="font-mono text-xs">
                          {tx.referenceCode}
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral">{tx.transactionType}</Badge>
                        </TableCell>
                        <TableCell
                          className={`font-mono font-semibold ${
                            isCredit
                              ? 'text-[var(--status-success)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatCoinAmount(tx.amount)} {symbol}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-secondary)]">
                          {new Date(tx.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedTxId(tx.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Pagination
                pagination={txQuery.data.pagination}
                onPageChange={(page) => setTxFilters((p) => ({ ...p, page }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionDetailModal
        open={selectedTxId !== null}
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
