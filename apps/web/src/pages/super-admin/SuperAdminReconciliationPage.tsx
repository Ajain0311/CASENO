import { useState } from 'react';
import { ArrowLeft, Play, RotateCcw, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CoinReconciliationRunDto } from '@caseno/shared';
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
import { Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Input, Label } from '@/components/ui/primitives';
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
  useCompensatingAdjustmentMutation,
  useReconciliationRunsQuery,
  useRunReconciliationMutation,
} from '@/hooks/useCoins';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function SuperAdminReconciliationPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [page, setPage] = useState(1);
  const [confirmRunOpen, setConfirmRunOpen] = useState(false);
  const [inspectRun, setInspectRun] = useState<CoinReconciliationRunDto | null>(null);

  const [compOpen, setCompOpen] = useState(false);
  const [origTxId, setOrigTxId] = useState('');
  const [compReason, setCompReason] = useState('');
  const [compIdemKey, setCompIdemKey] = useState(() => crypto.randomUUID());

  const runsQuery = useReconciliationRunsQuery({ page, pageSize: 20 });
  const runMutation = useRunReconciliationMutation();
  const compMutation = useCompensatingAdjustmentMutation();

  const handleRunReconciliation = async () => {
    try {
      const result = await runMutation.mutateAsync();
      pushToast({
        title:
          result.status === 'MATCHED'
            ? 'Reconciliation Matched'
            : 'Discrepancy Detected',
        description: `Checked ${result.walletsChecked} wallets and ${result.transactionsChecked} transactions.`,
        variant: result.status === 'MATCHED' ? 'success' : 'danger',
      });
    } catch (error) {
      pushToast({
        title: 'Reconciliation Failed',
        description:
          error instanceof ApiClientError ? error.message : 'Unable to run reconciliation.',
        variant: 'danger',
      });
    }
  };

  const handleCompensate = async () => {
    try {
      const tx = await compMutation.mutateAsync({
        originalTransactionId: origTxId.trim(),
        direction: 'REVERSE_FULL',
        reason: compReason.trim(),
        idempotencyKey: compIdemKey,
      });
      pushToast({
        title: 'Compensating Adjustment Posted',
        description: `Reference: ${tx.referenceCode}`,
        variant: 'success',
      });
      setCompOpen(false);
      setOrigTxId('');
      setCompReason('');
      setCompIdemKey(crypto.randomUUID());
    } catch (error) {
      pushToast({
        title: 'Adjustment Rejected',
        description:
          error instanceof ApiClientError ? error.message : 'Unable to post adjustment.',
        variant: 'danger',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button asChild size="sm" variant="ghost" className="-ml-2">
            <Link to="/super-admin/coins">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Virtual Coins
            </Link>
          </Button>
          <h1 className="text-xl font-semibold tracking-tight">
            Ledger Reconciliation & Compensating Adjustments
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Compares authoritative ledger entry sums against cached wallet balances and
            checks double-entry invariants. Discrepancies are never silently overwritten.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCompIdemKey(crypto.randomUUID());
              setCompOpen(true);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Compensating Adjustment
          </Button>
          <Button
            size="sm"
            disabled={runMutation.isPending}
            onClick={() => setConfirmRunOpen(true)}
          >
            <Play className="h-3.5 w-3.5" />
            Run Reconciliation Now
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[var(--accent-primary)]" />
            Reconciliation Runs
          </CardTitle>
          <CardDescription>
            Serverless-compatible on-demand integrity audits.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {runsQuery.isLoading ? (
            <LoadingState message="Loading reconciliation history..." />
          ) : runsQuery.isError ? (
            <ErrorState
              message="Unable to load reconciliation history."
              onRetry={() => void runsQuery.refetch()}
            />
          ) : !runsQuery.data || runsQuery.data.items.length === 0 ? (
            <EmptyState
              title="No reconciliation runs yet"
              description="Click 'Run Reconciliation Now' to verify all wallets and ledger entries."
            />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Wallets</TableHead>
                    <TableHead>Transactions</TableHead>
                    <TableHead>Issues</TableHead>
                    <TableHead>Issued Supply</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runsQuery.data.items.map((run) => (
                    <TableRow key={run.id}>
                      <TableCell>
                        <Badge
                          variant={run.status === 'MATCHED' ? 'success' : 'danger'}
                        >
                          {run.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {run.walletsChecked}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {run.transactionsChecked}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {run.issuesFound}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatCoinAmount(run.totalIssuedSupply)} VC
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(run.completedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setInspectRun(run)}
                        >
                          Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Pagination
                pagination={runsQuery.data.pagination}
                onPageChange={setPage}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmRunOpen}
        onOpenChange={setConfirmRunOpen}
        title="Execute Ledger Reconciliation"
        description="Verify all wallet balances against double-entry ledger totals and supply conservation?"
        confirmLabel="Run Reconciliation"
        onConfirm={() => void handleRunReconciliation()}
      />

      <Modal
        open={inspectRun !== null}
        onOpenChange={(open) => {
          if (!open) setInspectRun(null);
        }}
        title="Reconciliation Run Details"
        maxWidthClass="max-w-2xl"
      >
        {inspectRun && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-[var(--text-muted)]">Issued Supply</p>
                <p className="font-mono font-semibold">
                  {formatCoinAmount(inspectRun.totalIssuedSupply)} VC
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Treasury Balance</p>
                <p className="font-mono font-semibold">
                  {formatCoinAmount(inspectRun.totalTreasuryBalance)} VC
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Distributed Balance</p>
                <p className="font-mono font-semibold">
                  {formatCoinAmount(inspectRun.totalDistributedBalance)} VC
                </p>
              </div>
            </div>

            {!inspectRun.issues || inspectRun.issues.length === 0 ? (
              <EmptyState
                title="Zero discrepancies found"
                description="All wallets, transactions, and supply totals reconciled cleanly."
              />
            ) : (
              <div className="space-y-2">
                {inspectRun.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-[var(--radius-md)] border border-[var(--status-danger)]/40 bg-[var(--status-danger-bg)] p-3"
                  >
                    <p className="font-mono font-semibold">
                      [{issue.severity}] {issue.issueType}
                    </p>
                    <p className="mt-1">{issue.description}</p>
                    <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                      Expected: {issue.expectedValue ?? '—'} • Actual:{' '}
                      {issue.actualValue ?? '—'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={compOpen}
        onOpenChange={setCompOpen}
        title="Post Compensating Adjustment"
        description="Creates a new balanced reverse double-entry transaction linked to an existing COMPLETED transaction. Historical ledger rows are never edited."
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="comp-tx-id">Original Transaction UUID</Label>
            <Input
              id="comp-tx-id"
              placeholder="UUID of completed transaction to reverse"
              value={origTxId}
              onChange={(e) => setOrigTxId(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="comp-reason">Documented Correction Reason</Label>
            <Textarea
              id="comp-reason"
              placeholder="Document why this compensating transaction is required..."
              value={compReason}
              onChange={(e) => setCompReason(e.target.value)}
            />
          </div>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Idempotency Key: {compIdemKey}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCompOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={
                compMutation.isPending ||
                origTxId.trim().length < 32 ||
                compReason.trim().length < 5
              }
              onClick={() => void handleCompensate()}
            >
              Post Compensating Transaction
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
