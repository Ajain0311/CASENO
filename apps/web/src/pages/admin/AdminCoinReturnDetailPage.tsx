import { useState } from 'react';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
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
import { Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  useAdminCoinReturnDetailQuery,
  useApproveAdminCoinReturnMutation,
  useRejectAdminCoinReturnMutation,
} from '@/hooks/useCoinReturns';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function AdminCoinReturnDetailPage() {
  const { id } = useParams<{ id: string }>();
  const pushToast = useAppStore((s) => s.pushToast);

  const detailQuery = useAdminCoinReturnDetailQuery(id);
  const approveMutation = useApproveAdminCoinReturnMutation();
  const rejectMutation = useRejectAdminCoinReturnMutation();

  const [approveOpen, setApproveOpen] = useState(false);
  const [approvalRemarks, setApprovalRemarks] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading return request details..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Return Request Not Found"
        message={
          detailQuery.error instanceof ApiClientError
            ? detailQuery.error.message
            : 'Unable to load coin return request.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const reqItem = detailQuery.data;
  const isPending = reqItem.status === 'PENDING';

  const handleApprove = async () => {
    try {
      const updated = await approveMutation.mutateAsync({
        id: reqItem.id,
        input: {
          remarks: approvalRemarks.trim() || undefined,
          idempotencyKey: crypto.randomUUID(),
        },
      });
      setApproveOpen(false);
      pushToast({
        title: 'Coin Return Approved & Settled',
        description: `Completed ledger settlement (${updated.settlementTransactionRef ?? 'settled'}).`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Approval Failed',
        description:
          err instanceof ApiClientError ? err.message : 'Unable to approve return request.',
        variant: 'danger',
      });
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await rejectMutation.mutateAsync({
        id: reqItem.id,
        input: {
          reason: rejectionReason.trim(),
          idempotencyKey: crypto.randomUUID(),
        },
      });
      setRejectOpen(false);
      pushToast({
        title: 'Coin Return Rejected',
        description: `Reserved points returned to @${reqItem.playerUsername}'s available balance.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Rejection Failed',
        description:
          err instanceof ApiClientError ? err.message : 'Unable to reject return request.',
        variant: 'danger',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/coin-returns">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Queue
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-lg font-semibold">
                {reqItem.referenceCode}
              </h1>
              <ReturnStatusBadge status={reqItem.status} />
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Player {reqItem.playerDisplayName} (@{reqItem.playerUsername})
            </p>
          </div>
        </div>

        {isPending && (
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              onClick={() => setRejectOpen(true)}
              disabled={approveMutation.isPending || rejectMutation.isPending}
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
            <Button
              size="sm"
              onClick={() => setApproveOpen(true)}
              disabled={approveMutation.isPending || rejectMutation.isPending}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve & Credit Wallet
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Verification Summary</CardTitle>
            <CardDescription>
              Requested amount and verified parent Admin destination are locked and cannot be edited.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Return Amount</span>
              <span className="font-mono text-sm font-semibold">
                {formatCoinAmount(reqItem.amount)} VC
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Processing Mode</span>
              <Badge variant="neutral">
                {reqItem.processingMode === 'MANUAL_APPROVAL'
                  ? 'Manual Approval'
                  : 'Automatic'}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Submitted At</span>
              <span>{new Date(reqItem.submittedAt).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Expires At</span>
              <span>{new Date(reqItem.expiresAt).toLocaleString()}</span>
            </div>
            {reqItem.reservation && (
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Reservation</span>
                <Badge variant="neutral">{reqItem.reservation.status}</Badge>
              </div>
            )}
            {reqItem.settlementTransactionRef && (
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Completed Ledger Ref
                </span>
                <span className="font-mono font-semibold">
                  {reqItem.settlementTransactionRef}
                </span>
              </div>
            )}
            <div className="pt-2">
              <span className="text-[var(--text-secondary)]">Player Remarks</span>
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
              <span className="text-[var(--text-secondary)]">Photo Attachment</span>
              <AttachmentPreviewButton attachment={reqItem.attachment} />
            </div>
          </CardContent>
        </Card>

        <ReturnTimelineCard history={reqItem.statusHistory} />
      </div>

      <Modal
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title="Approve & Settle Coin Return"
        description={`Debits ${formatCoinAmount(reqItem.amount)} reserved VC from @${reqItem.playerUsername} and credits your Admin wallet atomically.`}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="approve-note">Optional Approval Note</Label>
            <Input
              id="approve-note"
              value={approvalRemarks}
              onChange={(e) => setApprovalRemarks(e.target.value)}
              placeholder="Optional audit note..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setApproveOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => void handleApprove()}
              disabled={approveMutation.isPending}
            >
              {approveMutation.isPending ? 'Settling...' : 'Confirm Approval'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject Coin Return Request"
        description={`Rejecting ${reqItem.referenceCode} releases ${formatCoinAmount(reqItem.amount)} VC back to @${reqItem.playerUsername}'s available balance.`}
      >
        <form onSubmit={(e) => void handleReject(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reject-reason">Rejection Reason *</Label>
            <Textarea
              id="reject-reason"
              rows={3}
              required
              minLength={3}
              maxLength={500}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why this return request is rejected..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={rejectMutation.isPending || rejectionReason.trim().length < 3}
            >
              {rejectMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
