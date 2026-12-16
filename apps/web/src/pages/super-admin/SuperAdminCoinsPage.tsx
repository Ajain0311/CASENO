import { useState } from 'react';
import {
  ArrowUpRight,
  Coins,
  Eye,
  PlusCircle,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
import { useAdminsQuery } from '@/hooks/useSuperAdmin';
import {
  useAllocateSuperAdminCoinsMutation,
  useBackfillWalletsMutation,
  useCoinIssuancesQuery,
  useIssueCoinsMutation,
  useSuperAdminCoinOverviewQuery,
  useSuperAdminCoinTransactionsQuery,
  useSuperAdminCoinTxDetailQuery,
  useSuperAdminWalletsQuery,
} from '@/hooks/useCoins';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function SuperAdminCoinsPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [tab, setTab] = useState<'wallets' | 'transactions' | 'issuances'>('wallets');
  const [walletFilters, setWalletFilters] = useState<Partial<ListCoinWalletsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [txFilters, setTxFilters] = useState<Partial<ListCoinTransactionsQuery>>({
    page: 1,
    pageSize: 20,
  });
  const [issuancePage, setIssuancePage] = useState(1);
  const [walletSearch, setWalletSearch] = useState('');
  const [txRefSearch, setTxRefSearch] = useState('');

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueAmount, setIssueAmount] = useState('');
  const [issueReason, setIssueReason] = useState('');
  const [issueIdempotencyKey, setIssueIdempotencyKey] = useState(() => crypto.randomUUID());
  const [confirmIssueOpen, setConfirmIssueOpen] = useState(false);

  const [allocOpen, setAllocOpen] = useState(false);
  const [allocAdminId, setAllocAdminId] = useState('');
  const [allocAmount, setAllocAmount] = useState('');
  const [allocRemarks, setAllocRemarks] = useState('');
  const [allocIdempotencyKey, setAllocIdempotencyKey] = useState(() => crypto.randomUUID());
  const [confirmAllocOpen, setConfirmAllocOpen] = useState(false);

  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [lastTxRef, setLastTxRef] = useState<string | null>(null);

  const overviewQuery = useSuperAdminCoinOverviewQuery();
  const walletsQuery = useSuperAdminWalletsQuery(walletFilters);
  const txQuery = useSuperAdminCoinTransactionsQuery(txFilters);
  const issuancesQuery = useCoinIssuancesQuery({ page: issuancePage, pageSize: 20 });
  const txDetailQuery = useSuperAdminCoinTxDetailQuery(selectedTxId);
  const activeAdminsQuery = useAdminsQuery({ page: 1, pageSize: 100, status: 'ACTIVE' });

  const issueMutation = useIssueCoinsMutation();
  const allocMutation = useAllocateSuperAdminCoinsMutation();
  const backfillMutation = useBackfillWalletsMutation();

  const overview = overviewQuery.data;
  const symbol = overview?.policy.coinSymbol ?? 'VC';

  const handleConfirmIssue = async () => {
    try {
      const tx = await issueMutation.mutateAsync({
        amount: issueAmount.trim(),
        reason: issueReason.trim(),
        idempotencyKey: issueIdempotencyKey,
      });
      setLastTxRef(tx.referenceCode);
      pushToast({
        title: tx.idempotentReplay ? 'Idempotent Replay' : 'Demonstration Coins Issued',
        description: `Reference: ${tx.referenceCode}`,
        variant: 'success',
      });
      setIssueOpen(false);
      setIssueAmount('');
      setIssueReason('');
      setIssueIdempotencyKey(crypto.randomUUID());
    } catch (error) {
      pushToast({
        title: 'Issuance Rejected',
        description:
          error instanceof ApiClientError ? error.message : 'Unable to issue coins.',
        variant: 'danger',
      });
    }
  };

  const handleConfirmAllocate = async () => {
    try {
      const tx = await allocMutation.mutateAsync({
        recipientUserId: allocAdminId,
        amount: allocAmount.trim(),
        remarks: allocRemarks.trim() || undefined,
        idempotencyKey: allocIdempotencyKey,
      });
      setLastTxRef(tx.referenceCode);
      pushToast({
        title: tx.idempotentReplay ? 'Idempotent Replay' : 'Coins Allocated to Admin',
        description: `Reference: ${tx.referenceCode}`,
        variant: 'success',
      });
      setAllocOpen(false);
      setAllocAmount('');
      setAllocRemarks('');
      setAllocIdempotencyKey(crypto.randomUUID());
    } catch (error) {
      pushToast({
        title: 'Allocation Rejected',
        description:
          error instanceof ApiClientError ? error.message : 'Unable to allocate coins.',
        variant: 'danger',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
            Virtual Coin Ledger & Treasury
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Non-purchasable, non-redeemable double-entry virtual point accounting.
            Arbitrary balance overwrites are disabled.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={backfillMutation.isPending}
            onClick={async () => {
              const res = await backfillMutation.mutateAsync();
              pushToast({
                title: 'Wallet Backfill Complete',
                description: `${res.provisionedCount} missing wallet(s) provisioned at zero balance.`,
                variant: 'success',
              });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Wallets
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/super-admin/coins/reconciliation">
              <Scale className="h-3.5 w-3.5" />
              Reconciliation
            </Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setIssueIdempotencyKey(crypto.randomUUID());
              setIssueOpen(true);
            }}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Issue Supply
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setAllocIdempotencyKey(crypto.randomUUID());
              setAllocOpen(true);
            }}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            Allocate to Admin
          </Button>
        </div>
      </div>

      {lastTxRef && (
        <div className="rounded-[var(--radius-md)] border border-[var(--status-success)]/40 bg-[var(--status-success-bg)] px-4 py-2.5 text-xs">
          Last completed transaction reference:{' '}
          <strong className="font-mono">{lastTxRef}</strong>
        </div>
      )}

      {overviewQuery.isLoading ? (
        <LoadingState message="Loading virtual coin ledger overview..." />
      ) : overviewQuery.isError || !overview ? (
        <ErrorState
          title="Virtual Coin Overview Unavailable"
          message={
            overviewQuery.error instanceof ApiClientError
              ? overviewQuery.error.message
              : 'Ensure PostgreSQL is configured and Phase 5 migrations are applied.'
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader>
                <CardDescription>Total Issued Supply</CardDescription>
                <CardTitle className="font-mono text-xl">
                  {formatCoinAmount(overview.supply.totalIssuedSupply)} {symbol}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Remaining Cap: {formatCoinAmount(overview.supply.remainingIssuableSupply)}{' '}
                {symbol}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Platform Treasury Balance</CardDescription>
                <CardTitle className="font-mono text-xl">
                  {formatCoinAmount(overview.supply.treasuryBalance)} {symbol}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Issued Today: {formatCoinAmount(overview.supply.dailyIssuedToday)} {symbol}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Distributed Points</CardDescription>
                <CardTitle className="font-mono text-xl">
                  {formatCoinAmount(
                    (
                      BigInt(overview.supply.distributedToAdmins) +
                      BigInt(overview.supply.distributedToPlayers)
                    ).toString(10),
                  )}{' '}
                  {symbol}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Admins: {formatCoinAmount(overview.supply.distributedToAdmins)} • Players:{' '}
                {formatCoinAmount(overview.supply.distributedToPlayers)}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Reconciliation Status</CardDescription>
                <CardTitle className="text-base">
                  {overview.latestReconciliation ? (
                    <Badge
                      variant={
                        overview.latestReconciliation.status === 'MATCHED'
                          ? 'success'
                          : 'danger'
                      }
                    >
                      {overview.latestReconciliation.status}
                    </Badge>
                  ) : (
                    <Badge variant="neutral">Not Run Yet</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {overview.latestReconciliation
                  ? `Issues: ${overview.latestReconciliation.issuesFound} • ${new Date(overview.latestReconciliation.completedAt).toLocaleString()}`
                  : 'Run reconciliation to verify ledger parity.'}
              </CardContent>
            </Card>
          </section>

          {overview.accountingAlerts.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <ShieldAlert className="h-4 w-4 text-[var(--status-warning)]" />
                  Recent Accounting Alerts
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 text-xs">
                {overview.accountingAlerts.map((a) => (
                  <Badge key={a.id} variant="warning">
                    {a.action} ({new Date(a.createdAt).toLocaleTimeString()})
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        <Button
          size="sm"
          variant={tab === 'wallets' ? 'primary' : 'outline'}
          onClick={() => setTab('wallets')}
        >
          <Coins className="h-3.5 w-3.5" />
          Wallets
        </Button>
        <Button
          size="sm"
          variant={tab === 'transactions' ? 'primary' : 'outline'}
          onClick={() => setTab('transactions')}
        >
          Transactions
        </Button>
        <Button
          size="sm"
          variant={tab === 'issuances' ? 'primary' : 'outline'}
          onClick={() => setTab('issuances')}
        >
          Issuance History
        </Button>
      </div>

      {tab === 'wallets' && (
        <Card>
          <CardHeader className="pb-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setWalletFilters((p) => ({
                  ...p,
                  page: 1,
                  search: walletSearch.trim() || undefined,
                }));
              }}
              className="grid gap-3 md:grid-cols-4"
            >
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  value={walletSearch}
                  onChange={(e) => setWalletSearch(e.target.value)}
                  placeholder="Search wallet owner username or display name..."
                  className="pl-8"
                />
              </div>
              <Select
                value={walletFilters.accountType ?? ''}
                onChange={(e) =>
                  setWalletFilters((p) => ({
                    ...p,
                    page: 1,
                    accountType: (e.target.value ||
                      undefined) as ListCoinWalletsQuery['accountType'],
                  }))
                }
              >
                <option value="">All Wallet Types</option>
                <option value="TREASURY">Treasury</option>
                <option value="ADMIN">Admin Wallets</option>
                <option value="PLAYER">Player Wallets</option>
                <option value="ISSUANCE_CONTRA">Issuance Contra</option>
              </Select>
              <Button type="submit" variant="outline">
                Filter
              </Button>
            </form>
          </CardHeader>
          <CardContent>
            {walletsQuery.isLoading ? (
              <LoadingState message="Loading virtual coin wallets..." />
            ) : walletsQuery.isError ? (
              <ErrorState
                message="Unable to load wallets."
                onRetry={() => void walletsQuery.refetch()}
              />
            ) : !walletsQuery.data || walletsQuery.data.items.length === 0 ? (
              <EmptyState title="No wallets found" />
            ) : (
              <div className="space-y-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Owner / Account</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead>Version</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {walletsQuery.data.items.map((w) => (
                      <TableRow key={w.id}>
                        <TableCell>
                          {w.ownerUsername ? (
                            <div>
                              <span className="font-medium">{w.ownerDisplayName}</span>
                              <p className="font-mono text-xs text-[var(--text-muted)]">
                                @{w.ownerUsername}
                              </p>
                            </div>
                          ) : (
                            <span className="font-mono text-xs font-semibold">
                              SYSTEM ({w.accountType})
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral">{w.accountType}</Badge>
                        </TableCell>
                        <TableCell>
                          {w.effectiveOwnerStatus ? (
                            <AccountStatusBadge status={w.effectiveOwnerStatus} />
                          ) : (
                            <Badge variant="neutral">System</Badge>
                          )}
                        </TableCell>
                        <TableCell className="font-mono font-semibold">
                          {formatCoinAmount(w.balance)} {symbol}
                        </TableCell>
                        <TableCell className="font-mono text-xs">v{w.version}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination
                  pagination={walletsQuery.data.pagination}
                  onPageChange={(page) => setWalletFilters((p) => ({ ...p, page }))}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'transactions' && (
        <Card>
          <CardHeader className="pb-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setTxFilters((p) => ({
                  ...p,
                  page: 1,
                  referenceCode: txRefSearch.trim() || undefined,
                }));
              }}
              className="grid gap-3 md:grid-cols-4"
            >
              <Input
                value={txRefSearch}
                onChange={(e) => setTxRefSearch(e.target.value)}
                placeholder="Search reference (TXN-...)"
              />
              <Select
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
                <option value="TREASURY_ISSUANCE">Treasury Issuance</option>
                <option value="SUPER_ADMIN_ALLOCATION">Super Admin Allocation</option>
                <option value="ADMIN_ALLOCATION">Admin Allocation</option>
                <option value="COMPENSATING_ADJUSTMENT">Compensating Adjustment</option>
              </Select>
              <div />
              <Button type="submit" variant="outline">
                Filter
              </Button>
            </form>
          </CardHeader>
          <CardContent>
            {txQuery.isLoading ? (
              <LoadingState message="Loading transaction ledger..." />
            ) : txQuery.isError ? (
              <ErrorState
                message="Unable to load transactions."
                onRetry={() => void txQuery.refetch()}
              />
            ) : !txQuery.data || txQuery.data.items.length === 0 ? (
              <EmptyState title="No coin transactions recorded" />
            ) : (
              <div className="space-y-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Flow</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead className="text-right">Details</TableHead>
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
                            Inspect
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
      )}

      {tab === 'issuances' && (
        <Card>
          <CardHeader>
            <CardTitle>Treasury Issuance Log</CardTitle>
            <CardDescription>
              Immutable record of all authorized demonstration virtual point issuances.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {issuancesQuery.isLoading ? (
              <LoadingState message="Loading issuance history..." />
            ) : !issuancesQuery.data || issuancesQuery.data.items.length === 0 ? (
              <EmptyState title="No treasury issuances recorded" />
            ) : (
              <div className="space-y-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Supply After</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {issuancesQuery.data.items.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-xs">{row.referenceCode}</TableCell>
                        <TableCell className="font-mono font-semibold">
                          +{formatCoinAmount(row.amount)} {symbol}
                        </TableCell>
                        <TableCell className="text-xs">{row.reason}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {formatCoinAmount(row.totalIssuedSupplyAfter)} {symbol}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--text-secondary)]">
                          {new Date(row.createdAt).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination
                  pagination={issuancesQuery.data.pagination}
                  onPageChange={setIssuancePage}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Issue Demonstration Coins Modal */}
      <Modal
        open={issueOpen}
        onOpenChange={setIssueOpen}
        title="Issue Demonstration Virtual Coins"
        description="Credits the Platform Treasury via a balanced double-entry against the Issuance Contra account."
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="issue-amt">Integer Amount ({symbol})</Label>
            <Input
              id="issue-amt"
              inputMode="numeric"
              placeholder="100000"
              value={issueAmount}
              onChange={(e) => setIssueAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="issue-reason">Documented Reason</Label>
            <Textarea
              id="issue-reason"
              placeholder="Explain why demonstration points are being issued..."
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value)}
            />
          </div>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Idempotency Key: {issueIdempotencyKey}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIssueOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                issueMutation.isPending ||
                !/^[1-9][0-9]*$/.test(issueAmount.trim()) ||
                issueReason.trim().length < 5
              }
              onClick={() => setConfirmIssueOpen(true)}
            >
              Review Issuance
            </Button>
          </div>
        </div>
      </Modal>

      {/* Allocate to Admin Modal */}
      <Modal
        open={allocOpen}
        onOpenChange={setAllocOpen}
        title="Allocate Virtual Coins to Admin"
        description="Transfers non-monetary virtual points atomically from the Platform Treasury to an active Admin wallet."
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="sa-alloc-admin">Recipient Active Admin</Label>
            <Select
              id="sa-alloc-admin"
              value={allocAdminId}
              onChange={(e) => setAllocAdminId(e.target.value)}
            >
              <option value="">Select Admin...</option>
              {activeAdminsQuery.data?.items.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} (@{a.username})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="sa-alloc-amt">Integer Amount ({symbol})</Label>
            <Input
              id="sa-alloc-amt"
              inputMode="numeric"
              placeholder="5000"
              value={allocAmount}
              onChange={(e) => setAllocAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sa-alloc-remarks">Remarks (Optional)</Label>
            <Textarea
              id="sa-alloc-remarks"
              value={allocRemarks}
              onChange={(e) => setAllocRemarks(e.target.value)}
            />
          </div>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Idempotency Key: {allocIdempotencyKey}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAllocOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                allocMutation.isPending ||
                !allocAdminId ||
                !/^[1-9][0-9]*$/.test(allocAmount.trim())
              }
              onClick={() => setConfirmAllocOpen(true)}
            >
              Review Allocation
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmIssueOpen}
        onOpenChange={setConfirmIssueOpen}
        title="Confirm Treasury Issuance"
        description={`Issue ${formatCoinAmount(issueAmount || '0')} ${symbol} into the Platform Treasury? This creates an immutable ledger entry.`}
        confirmLabel="Confirm Issuance"
        onConfirm={() => void handleConfirmIssue()}
      />

      <ConfirmDialog
        open={confirmAllocOpen}
        onOpenChange={setConfirmAllocOpen}
        title="Confirm Admin Allocation"
        description={`Allocate ${formatCoinAmount(allocAmount || '0')} ${symbol} from the Platform Treasury to the selected Admin?`}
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
