import type { CoinTransactionDetailDto } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCoinAmount } from '@/services/coins.service';

export function TransactionDetailModal({
  open,
  onOpenChange,
  transaction,
  isLoading,
  isError,
  coinSymbol = 'VC',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: CoinTransactionDetailDto;
  isLoading: boolean;
  isError: boolean;
  coinSymbol?: string;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={
        transaction
          ? `Transaction ${transaction.referenceCode}`
          : 'Transaction Details'
      }
      description="Read-only double-entry virtual coin transaction record."
      maxWidthClass="max-w-3xl"
    >
      {isLoading ? (
        <LoadingState message="Loading transaction ledger entries..." />
      ) : isError || !transaction ? (
        <ErrorState message="Unable to load transaction details." />
      ) : (
        <div className="space-y-4 text-xs">
          <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 sm:grid-cols-3">
            <div>
              <p className="text-[var(--text-muted)]">Reference Code</p>
              <p className="font-mono font-semibold">{transaction.referenceCode}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Type & Status</p>
              <div className="mt-0.5 flex gap-1.5">
                <Badge variant="neutral">{transaction.transactionType}</Badge>
                <Badge variant={transaction.status === 'COMPLETED' ? 'success' : 'danger'}>
                  {transaction.status}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Amount</p>
              <p className="font-mono text-sm font-semibold">
                {formatCoinAmount(transaction.amount)} {coinSymbol}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Source</p>
              <p className="font-mono">
                {transaction.sourceAccountType}
                {transaction.sourceOwnerUsername
                  ? ` (@${transaction.sourceOwnerUsername})`
                  : ''}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Destination</p>
              <p className="font-mono">
                {transaction.destinationAccountType}
                {transaction.destinationOwnerUsername
                  ? ` (@${transaction.destinationOwnerUsername})`
                  : ''}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Initiating Actor</p>
              <p className="font-mono">{transaction.actorUsername ?? 'System'}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Config Version</p>
              <p className="font-mono">v{transaction.configVersion}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Request Correlation ID</p>
              <p className="truncate font-mono">{transaction.requestId ?? '—'}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Completed At</p>
              <p>
                {transaction.completedAt
                  ? new Date(transaction.completedAt).toLocaleString()
                  : '—'}
              </p>
            </div>
            {transaction.remarks && (
              <div className="sm:col-span-3">
                <p className="text-[var(--text-muted)]">Remarks</p>
                <p className="text-[var(--text-primary)]">{transaction.remarks}</p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-[var(--text-primary)]">
              Balanced Double-Entry Ledger Lines
            </h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Direction</TableHead>
                  <TableHead>Wallet</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Balance After</TableHead>
                  <TableHead>Entry Hash</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transaction.entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <Badge
                        variant={entry.direction === 'CREDIT' ? 'success' : 'warning'}
                      >
                        {entry.direction}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {entry.walletAccountType}
                      {entry.ownerUsername ? ` (@${entry.ownerUsername})` : ''}
                    </TableCell>
                    <TableCell className="font-mono">
                      {formatCoinAmount(entry.amount)} {coinSymbol}
                    </TableCell>
                    <TableCell className="font-mono">
                      {formatCoinAmount(entry.balanceAfter)} {coinSymbol}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-[var(--text-muted)]">
                      {entry.entryHash.slice(0, 14)}...
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </Modal>
  );
}
