import { useState } from 'react';
import { ArrowLeft, Ban, Copy } from 'lucide-react';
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
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  useCancelPlayerCoinReturnMutation,
  usePlayerCoinReturnDetailQuery,
} from '@/hooks/useCoinReturns';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function PlayerCoinReturnDetailPage() {
  const { id } = useParams<{ id: string }>();
  const pushToast = useAppStore((s) => s.pushToast);
  const detailQuery = usePlayerCoinReturnDetailQuery(id);
  const cancelMutation = useCancelPlayerCoinReturnMutation();

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading return request details..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Return Request Unavailable"
        message={
          detailQuery.error instanceof ApiClientError
            ? detailQuery.error.message
            : 'Unable to load coin return details.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const reqItem = detailQuery.data;
  const canCancel =
    reqItem.status === 'PENDING' && reqItem.policySnapshot.playerCancellationEnabled;

  const handleConfirmCancel = async () => {
    try {
      await cancelMutation.mutateAsync({
        id: reqItem.id,
        input: {
          reason: cancelReason.trim() || undefined,
          idempotencyKey: crypto.randomUUID(),
        },
      });
      setCancelDialogOpen(false);
      pushToast({
        title: 'Return Request Cancelled',
        description: `Reserved points for ${reqItem.referenceCode} have been released.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Cancellation Failed',
        description:
          err instanceof ApiClientError
            ? err.message
            : 'Unable to cancel coin return request.',
        variant: 'danger',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/player/coin-returns">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-lg font-semibold">
                {reqItem.referenceCode}
              </h1>
              <button
                type="button"
                aria-label="Copy reference code"
                onClick={() => void navigator.clipboard?.writeText(reqItem.referenceCode)}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <ReturnStatusBadge status={reqItem.status} />
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Submitted {new Date(reqItem.submittedAt).toLocaleString()}
            </p>
          </div>
        </div>

        {canCancel && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setCancelDialogOpen(true)}
            disabled={cancelMutation.isPending}
          >
            <Ban className="h-3.5 w-3.5" />
            Cancel Request
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Request Summary</CardTitle>
            <CardDescription>
              Snapshotted policy version v{reqItem.configVersion} (
              {reqItem.processingMode === 'MANUAL_APPROVAL'
                ? 'Manual Approval'
                : 'Automatic Settlement'}
              )
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Requested Amount</span>
              <span className="font-mono font-semibold">
                {formatCoinAmount(reqItem.amount)} VC
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Parent Admin</span>
              <span>
                {reqItem.parentAdminDisplayName} (@{reqItem.parentAdminUsername})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Reservation Status</span>
              <span>
                {reqItem.reservation ? (
                  <Badge variant="neutral">{reqItem.reservation.status}</Badge>
                ) : (
                  'Direct Settlement (No Reservation)'
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Expires At</span>
              <span>{new Date(reqItem.expiresAt).toLocaleString()}</span>
            </div>
            {reqItem.completedAt && (
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Completed At</span>
                <span>{new Date(reqItem.completedAt).toLocaleString()}</span>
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
              <p className="mt-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface-muted)] p-2 text-[var(--text-primary)]">
                {reqItem.remarks ?? 'No remarks provided.'}
              </p>
            </div>
            {reqItem.rejectionReason && (
              <div className="pt-1">
                <span className="text-[var(--status-danger-fg)]">Rejection Reason</span>
                <p className="mt-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface-muted)] p-2 text-[var(--text-primary)]">
                  {reqItem.rejectionReason}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              <span className="text-[var(--text-secondary)]">Attachment</span>
              <AttachmentPreviewButton attachment={reqItem.attachment} />
            </div>
          </CardContent>
        </Card>

        <ReturnTimelineCard history={reqItem.statusHistory} />
      </div>

      <Modal
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        title="Cancel Coin Return Request?"
        description={`Cancelling ${reqItem.referenceCode} releases ${formatCoinAmount(reqItem.amount)} reserved VC back to your available balance.`}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Optional Cancellation Note</label>
            <Input
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancelling..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
            >
              Keep Pending
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={cancelMutation.isPending}
              onClick={() => void handleConfirmCancel()}
            >
              {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancel'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
