import { useRef, useState } from 'react';
import { ArrowUpRight, Coins, Eye, Search } from 'lucide-react';
import type { ListCoinTransactionsQuery, ListCoinWalletsQuery } from '@caseno/validation';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Input, Label } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { AccountStatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useAdminCoinOverviewQuery,
  useAdminCoinTransactionsQuery,
  useAdminCoinTxDetailQuery,
  useAdminPlayerWalletsQuery,
  useAllocateAdminCoinsMutation,
} from '@/hooks/useCoins';
import { ApiClientError } from '@/services/api-client';
import {
  checkCoinAffordability,
  isInsufficientBalanceError,
} from '@/lib/wallet-balance';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function AdminCoinsPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [walletFilters, setWalletFilters] = useState<Partial<ListCoinWalletsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [txFilters, setTxFilters] = useState<Partial<ListCoinTransactionsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [searchInput, setSearchInput] = useState('');
  const [txRefSearch, setTxRefSearch] = useState('');

  const [allocOpen, setAllocOpen] = useState(false);
  const [recipientUserId, setRecipientUserId] = useState('');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [lastTxRef, setLastTxRef] = useState<string | null>(null);

  const overviewQuery = useAdminCoinOverviewQuery();
  const playerWalletsQuery = useAdminPlayerWalletsQuery(walletFilters);
  const allActiveWalletsQuery = useAdminPlayerWalletsQuery({ page: 1, pageSize: 100 });
  const txQuery = useAdminCoinTransactionsQuery(txFilters);
  const txDetailQuery = useAdminCoinTxDetailQuery(selectedTxId);
  const allocMutation = useAllocateAdminCoinsMutation();

  const overview = overviewQuery.data;
  const symbol = overview?.policy.coinSymbol ?? 'VC';
  const allocatingRef = useRef(false);
  const parsedAllocAmount = /^[1-9][0-9]*$/.test(amount.trim()) ? Number(amount.trim()) : null;
  const allocAffordability = checkCoinAffordability({
    wallet: overview?.ownWallet ?? null,
    isLoading: overviewQuery.isLoading,
    requiredAmount: parsedAllocAmount ?? 0,
    actionLabel: 'This transfer',
  });

  const openAllocateForPlayer = (userId = '') => {
    setRecipientUserId(userId);
    setAmount('');
    setRemarks('');
    setIdempotencyKey(crypto.randomUUID());
    setAllocOpen(true);
  };

  const handleConfirmAllocate = async () => {
    if (allocatingRef.current || allocMutation.isPending) return;
    if (parsedAllocAmount === null || !allocAffordability.canProceed) {
      return;
    }
    allocatingRef.current = true;
    try {
      const tx = await allocMutation.mutateAsync({
        recipientUserId,
        amount: amount.trim(),
        remarks: remarks.trim() || undefined,
        idempotencyKey,
      });
      setLastTxRef(tx.referenceCode);
      pushToast({
        title: tx.idempotentReplay ? 'Idempotent Replay' : 'Virtual Coins Allocated',
        description: `Reference: ${tx.referenceCode}`,
        variant: 'success',
      });
      setAllocOpen(false);
    } catch (error) {
      let msg =
        error instanceof ApiClientError ? error.message : 'Unable to allocate coins.';
      if (error instanceof ApiClientError && isInsufficientBalanceError(error)) {
        const refreshed = await overviewQuery.refetch();
        const freshCheck = checkCoinAffordability({
          wallet: refreshed.data?.ownWallet ?? null,
          isLoading: false,
          requiredAmount: parsedAllocAmount,
          actionLabel: 'This transfer',
        });
        if (freshCheck.message) msg = freshCheck.message;
        setConfirmOpen(false);
      }
      pushToast({
        title: 'Allocation Failed',
        description: msg,
        variant: 'danger',
      });
    } finally {
      allocatingRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
            Virtual Coins & Player Allocations
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Allocate non-monetary virtual points from your Admin wallet exclusively to
            your assigned active Players.
          </p>
        </div>

        <Button
          size="sm"
          disabled={!overview?.policy.moduleEnabled || overview.policy.maintenanceMode}
          onClick={() => openAllocateForPlayer('')}
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          Allocate to Player
        </Button>
      </div>

      {lastTxRef && (
        <div className="rounded-[var(--radius-md)] border border-[var(--status-success)]/40 bg-[var(--status-success-bg)] px-4 py-2.5 text-xs">
          Completed transaction reference:{' '}
          <strong className="font-mono">{lastTxRef}</strong>
        </div>
      )}

      {overviewQuery.isLoading ? (
        <LoadingState message="Loading Admin virtual wallet..." />
      ) : overviewQuery.isError || !overview ? (
        <ErrorState
          title="Virtual Wallet Unavailable"
          message={
            overviewQuery.error instanceof ApiClientError
              ? overviewQuery.error.message
              : 'Database unavailable.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <Coins className="h-3.5 w-3.5" />
                My Available Balance
              </CardDescription>
              <CardTitle className="font-mono text-2xl">
                {formatCoinAmount(overview.ownWallet.balance)} {symbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Non-monetary {overview.policy.coinDisplayName}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Daily Allocation Remaining</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {formatCoinAmount(overview.dailyRemainingAllocation)} {symbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Used today: {formatCoinAmount(overview.dailyAllocatedToday)} /{' '}
              {formatCoinAmount(overview.policy.dailyAdminAllocationLimit)} {symbol}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Assigned Players Total</CardDescription>
              <CardTitle className="font-mono text-2xl">
                {formatCoinAmount(overview.assignedPlayersTotalBalance)} {symbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Scoped strictly to your Player network
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Per-Operation Limits</CardDescription>
              <CardTitle className="font-mono text-base">
                {formatCoinAmount(overview.policy.minAllocationAmount)} –{' '}
                {formatCoinAmount(overview.policy.maxAllocationAmount)} {symbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--text-secondary)]">
              Status:{' '}
              {overview.policy.maintenanceMode
                ? 'Maintenance'
                : overview.policy.moduleEnabled
                  ? 'Active'
                  : 'Disabled'}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Assigned Player Wallets */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Assigned Player Wallets</CardTitle>
              <CardDescription>
                Only Players directly linked to your Admin account appear here.
              </CardDescription>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setWalletFilters((p) => ({
                  ...p,
                  page: 1,
                  search: searchInput.trim() || undefined,
                }));
              }}
              className="flex gap-2"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search player..."
                  className="pl-8"
                />
              </div>
              <Button type="submit" size="sm" variant="outline">
                Search
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          {playerWalletsQuery.isLoading ? (
            <LoadingState message="Loading Player wallets..." />
          ) : !playerWalletsQuery.data || playerWalletsQuery.data.items.length === 0 ? (
            <EmptyState title="No assigned Player wallets found" />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead>Effective Status</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {playerWalletsQuery.data.items.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell>
                        <div className="font-medium">{w.ownerDisplayName}</div>
                        <div className="font-mono text-xs text-[var(--text-muted)]">
                          @{w.ownerUsername}
                        </div>
                      </TableCell>
                      <TableCell>
                        {w.effectiveOwnerStatus && (
                          <AccountStatusBadge status={w.effectiveOwnerStatus} />
                        )}
                      </TableCell>
                      <TableCell className="font-mono font-semibold">
                        {formatCoinAmount(w.balance)} {symbol}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={w.effectiveOwnerStatus !== 'ACTIVE'}
                          onClick={() => openAllocateForPlayer(w.ownerUserId ?? '')}
                        >
                          Allocate
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                pagination={playerWalletsQuery.data.pagination}
                onPageChange={(page) => setWalletFilters((p) => ({ ...p, page }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Scoped Transaction History */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Scoped Transaction History</CardTitle>
              <CardDescription>
                Read-only double-entry ledger records for your wallet and assigned Players.
              </CardDescription>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setTxFilters((p) => ({
                  ...p,
                  page: 1,
                  referenceCode: txRefSearch.trim() || undefined,
                }));
              }}
              className="flex gap-2"
            >
              <Input
                value={txRefSearch}
                onChange={(e) => setTxRefSearch(e.target.value)}
                placeholder="Reference code..."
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
          ) : !txQuery.data || txQuery.data.items.length === 0 ? (
            <EmptyState title="No virtual coin transactions yet" />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Flow</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Inspect</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {txQuery.data.items.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="font-mono text-xs">{tx.referenceCode}</TableCell>
                      <TableCell>
                        <Badge variant="neutral">{tx.transactionType}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {tx.sourceOwnerUsername ?? tx.sourceAccountType} →{' '}
                        {tx.destinationOwnerUsername ?? tx.destinationAccountType}
                      </TableCell>
                      <TableCell className="font-mono font-semibold">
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
                  ))}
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

      <Modal
        open={allocOpen}
        onOpenChange={setAllocOpen}
        title="Allocate Virtual Coins to Player"
        description="Deducts from your Admin wallet and credits the selected assigned active Player atomically."
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="admin-alloc-player">Assigned Active Player</Label>
            <Select
              id="admin-alloc-player"
              value={recipientUserId}
              onChange={(e) => setRecipientUserId(e.target.value)}
            >
              <option value="">Select Player...</option>
              {allActiveWalletsQuery.data?.items
                .filter((w) => w.effectiveOwnerStatus === 'ACTIVE' && w.ownerUserId)
                .map((w) => (
                  <option key={w.id} value={w.ownerUserId!}>
                    {w.ownerDisplayName} (@{w.ownerUsername}) — Bal:{' '}
                    {formatCoinAmount(w.balance)} {symbol}
                  </option>
                ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-alloc-amt">Integer Amount ({symbol})</Label>
            <Input
              id="admin-alloc-amt"
              inputMode="numeric"
              placeholder="100"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {parsedAllocAmount !== null && !allocAffordability.canProceed && allocAffordability.message && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-[var(--status-danger-fg)]"
              >
                {allocAffordability.message}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-alloc-remarks">Remarks (Optional)</Label>
            <Textarea
              id="admin-alloc-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Idempotency Key: {idempotencyKey}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAllocOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                allocMutation.isPending ||
                !recipientUserId ||
                parsedAllocAmount === null ||
                !allocAffordability.canProceed
              }
              onClick={() => setConfirmOpen(true)}
            >
              {allocAffordability.isChecking ? 'Checking balance…' : 'Review Allocation'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Player Allocation"
        description={`Allocate ${formatCoinAmount(amount || '0')} ${symbol} from your Admin wallet to the selected Player?`}
        confirmLabel="Confirm Allocation"
        onConfirm={() => void handleConfirmAllocate()}
      />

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
