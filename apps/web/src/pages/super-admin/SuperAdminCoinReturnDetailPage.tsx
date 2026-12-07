import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AttachmentPreviewButton } from '@/components/coin-returns/AttachmentPreviewButton';
import { ReturnStatusBadge } from '@/components/coin-returns/ReturnStatusBadge';
import { ReturnTimelineCard } from '@/components/coin-returns/ReturnTimelineCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useSuperAdminCoinReturnDetailQuery } from '@/hooks/useCoinReturns';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

export function SuperAdminCoinReturnDetailPage() {
  const { id } = useParams<{ id: string }>();
  const detailQuery = useSuperAdminCoinReturnDetailQuery(id);

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading return request audit details..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Return Request Unavailable"
        message={
          detailQuery.error instanceof ApiClientError
            ? detailQuery.error.message
            : 'Unable to load coin return audit record.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const reqItem = detailQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/super-admin/coin-returns">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Overview
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-lg font-semibold">
                {reqItem.referenceCode}
              </h1>
              <ReturnStatusBadge status={reqItem.status} />
              <Badge variant="neutral">Read-Only Audit View</Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Player @{reqItem.playerUsername} → Parent Admin @{reqItem.parentAdminUsername}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Audit & Settlement Record</CardTitle>
            <CardDescription>
              Policy Snapshot v{reqItem.configVersion} •{' '}
              {reqItem.processingMode === 'MANUAL_APPROVAL'
                ? 'Manual Approval'
                : 'Automatic Processing'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Amount</span>
              <span className="font-mono text-sm font-semibold">
                {formatCoinAmount(reqItem.amount)} VC
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Player</span>
              <span>
                {reqItem.playerDisplayName} (@{reqItem.playerUsername})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Parent Admin</span>
              <span>
                {reqItem.parentAdminDisplayName} (@{reqItem.parentAdminUsername})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Submitted At</span>
              <span>{new Date(reqItem.submittedAt).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Expires At</span>
              <span>{new Date(reqItem.expiresAt).toLocaleString()}</span>
            </div>
            {reqItem.reviewedByUsername && (
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Reviewed By</span>
                <span>@{reqItem.reviewedByUsername}</span>
              </div>
            )}
            {reqItem.settlementTransactionRef && (
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Ledger Transaction Ref
                </span>
                <span className="font-mono font-semibold">
                  {reqItem.settlementTransactionRef}
                </span>
              </div>
            )}
            <div className="pt-2">
              <span className="text-[var(--text-secondary)]">Remarks</span>
              <p className="mt-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface-muted)] p-2">
                {reqItem.remarks ?? 'None'}
              </p>
            </div>
            {reqItem.rejectionReason && (
              <div className="pt-1">
                <span className="text-[var(--status-danger-fg)]">Rejection Reason</span>
                <p className="mt-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface-muted)] p-2">
                  {reqItem.rejectionReason}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              <span className="text-[var(--text-secondary)]">Authorized Attachment</span>
              <AttachmentPreviewButton attachment={reqItem.attachment} />
            </div>
          </CardContent>
        </Card>

        <ReturnTimelineCard history={reqItem.statusHistory} />
      </div>
    </div>
  );
}
