import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, Loader2, ShieldAlert, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { AttachmentDto } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/form-controls';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  useDeleteUnclaimedAttachmentMutation,
  usePlayerCoinReturnOverviewQuery,
  useSubmitPlayerCoinReturnMutation,
} from '@/hooks/useCoinReturns';
import { ApiClientError } from '@/services/api-client';
import {
  checkCoinAffordability,
  isInsufficientBalanceError,
} from '@/lib/wallet-balance';
import {
  completeAttachmentUpload,
  computeFileSha256Hex,
  inspectBrowserImageDimensions,
  requestAttachmentUploadIntent,
  uploadToSignedStorageUrl,
} from '@/services/coin-returns.service';
import { formatCoinAmount } from '@/services/coins.service';
import { useAppStore } from '@/stores/useAppStore';

export function PlayerCoinReturnNewPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const overviewQuery = usePlayerCoinReturnOverviewQuery();
  const submitMutation = useSubmitPlayerCoinReturnMutation();
  const deleteAttachmentMutation = useDeleteUnclaimedAttachmentMutation();

  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [stagedAttachment, setStagedAttachment] = useState<AttachmentDto | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const data = overviewQuery.data;
  const symbol = data?.policy.coinSymbol ?? 'VC';

  const handleFileChange = async (file: File | undefined) => {
    if (!file || !data) return;
    setUploadError(null);

    if (!data.policy.storageConfigured) {
      setUploadError(
        'Private object storage is currently unconfigured (STORAGE_UNCONFIGURED). You may still submit without an attachment if optional.',
      );
      return;
    }

    if (!data.policy.allowedImageFormats.includes(file.type)) {
      setUploadError(
        `Unsupported image format (${file.type || 'unknown'}). Allowed: ${data.policy.allowedImageFormats.join(', ')}.`,
      );
      return;
    }

    if (file.size > data.policy.maxAttachmentSizeBytes) {
      setUploadError(
        `File exceeds maximum size (${(data.policy.maxAttachmentSizeBytes / (1024 * 1024)).toFixed(1)} MB).`,
      );
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return localUrl;
    });

    setUploadingImage(true);
    try {
      if (stagedAttachment) {
        await deleteAttachmentMutation.mutateAsync(stagedAttachment.id).catch(() => undefined);
        setStagedAttachment(null);
      }

      const [sha256Checksum, dims] = await Promise.all([
        computeFileSha256Hex(file),
        inspectBrowserImageDimensions(file),
      ]);

      const intent = await requestAttachmentUploadIntent({
        mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
        byteSize: file.size,
        originalFilename: file.name,
        sha256Checksum,
        ...(dims ? { width: dims.width, height: dims.height } : {}),
      });

      await uploadToSignedStorageUrl(intent, file);
      const attachment = await completeAttachmentUpload(intent.uploadSessionId);
      setStagedAttachment(attachment);
      pushToast({
        title: 'Attachment Staged',
        description: `${attachment.originalFilename} verified and stored privately.`,
        variant: 'success',
      });
    } catch (err) {
      const msg =
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Failed to stage attachment.';
      setUploadError(msg);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveAttachment = async () => {
    setUploadError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (stagedAttachment) {
      const idToRemove = stagedAttachment.id;
      setStagedAttachment(null);
      await deleteAttachmentMutation.mutateAsync(idToRemove).catch(() => undefined);
    }
  };

  const trimmedAmount = amount.trim();
  const parsedAmount = /^[1-9][0-9]*$/.test(trimmedAmount) ? Number(trimmedAmount) : null;
  const affordability = checkCoinAffordability({
    wallet: data?.wallet ?? null,
    isLoading: overviewQuery.isLoading,
    requiredAmount: parsedAmount ?? 0,
    actionLabel: 'This return',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitMutation.isPending) return;
    setSubmitError(null);

    if (parsedAmount === null) {
      setSubmitError('Please enter a valid whole-number coin amount.');
      return;
    }
    if (!affordability.canProceed) {
      setSubmitError(affordability.message);
      return;
    }

    submittingRef.current = true;
    try {
      const created = await submitMutation.mutateAsync({
        amount: trimmedAmount,
        remarks: remarks.trim() || undefined,
        attachmentId: stagedAttachment?.id,
        idempotencyKey,
      });
      pushToast({
        title: 'Coin Return Submitted',
        description: `Request ${created.referenceCode} is ${created.status}.`,
        variant: 'success',
      });
      navigate(`/player/coin-returns/${created.id}`);
    } catch (err) {
      setIdempotencyKey(crypto.randomUUID());
      let msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit coin return request.';
      if (err instanceof ApiClientError && isInsufficientBalanceError(err)) {
        const refreshed = await overviewQuery.refetch();
        const freshCheck = checkCoinAffordability({
          wallet: refreshed.data?.wallet ?? null,
          isLoading: false,
          requiredAmount: parsedAmount,
          actionLabel: 'This return',
        });
        if (freshCheck.message) {
          msg = freshCheck.message;
        }
      }
      setSubmitError(msg);
      pushToast({
        title: 'Submission Failed',
        description: msg,
        variant: 'danger',
      });
    } finally {
      submittingRef.current = false;
    }
  };

  if (overviewQuery.isLoading) {
    return <LoadingState message="Loading return request policy..." />;
  }

  if (overviewQuery.isError || !data) {
    return (
      <ErrorState
        title="Unable to Load Form"
        message={
          overviewQuery.error instanceof ApiClientError
            ? overviewQuery.error.message
            : 'Failed to load Player coin return configuration.'
        }
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  const mandatoryAttachmentBlocked =
    data.policy.attachmentRequired && !data.policy.storageConfigured;
  const blockedByPolicy =
    !data.policy.moduleEnabled || data.policy.maintenanceMode || mandatoryAttachmentBlocked;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight">Request Coin Return</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Submit non-monetary virtual coins back to your assigned administrator.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/player/coin-returns">
            <ArrowLeft className="h-3.5 w-3.5" />
            My Requests
          </Link>
        </Button>
      </div>

      {blockedByPolicy && (
        <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3.5 text-xs text-[var(--status-warning-fg)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Coin Return Submission Paused</p>
            <p>
              {mandatoryAttachmentBlocked
                ? 'Attachments are required by current configuration, but private storage is unconfigured (STORAGE_UNCONFIGURED).'
                : data.policy.maintenanceMode
                  ? 'Platform maintenance mode is active.'
                  : 'Coin return requests are currently disabled by platform settings.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Available Balance</CardDescription>
            <CardTitle className="font-mono text-lg">
              {formatCoinAmount(data.wallet.availableBalance)} {symbol}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Reserved Balance</CardDescription>
            <CardTitle className="font-mono text-lg">
              {formatCoinAmount(data.wallet.reservedBalance)} {symbol}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified Recipient Admin</CardDescription>
            <CardTitle className="text-sm font-medium">
              {data.parentAdmin.displayName} (@{data.parentAdmin.username})
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Coin Return Details</CardTitle>
              <CardDescription>
                Min {formatCoinAmount(data.policy.minReturnAmount)} {symbol} • Max{' '}
                {formatCoinAmount(data.policy.maxReturnAmount)} {symbol} • Daily Remaining{' '}
                {formatCoinAmount(data.dailyRemainingReturn)} {symbol}
              </CardDescription>
            </div>
            <Badge variant="neutral">
              {data.policy.processingMode === 'MANUAL_APPROVAL'
                ? 'Manual Parent Approval'
                : 'Automatic Processing'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="return-amount">Return Amount ({symbol}) *</Label>
              <Input
                id="return-amount"
                inputMode="numeric"
                pattern="[1-9][0-9]*"
                placeholder="e.g. 500"
                value={amount}
                onChange={(e) => {
                  setSubmitError(null);
                  setAmount(e.target.value);
                }}
                required
                disabled={blockedByPolicy}
              />
              {parsedAmount !== null && !affordability.canProceed && affordability.message && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-medium text-[var(--status-danger-fg)]"
                >
                  {affordability.message}
                </p>
              )}
              {submitError && (parsedAmount === null || affordability.canProceed) && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[var(--status-danger-fg)]"
                >
                  {submitError}
                </p>
              )}
              <p className="text-[11px] text-[var(--text-secondary)]">
                Whole integer between {formatCoinAmount(data.policy.minReturnAmount)} and{' '}
                {formatCoinAmount(data.policy.maxReturnAmount)}.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="parent-admin-readonly">Verified Parent Admin</Label>
              <Input
                id="parent-admin-readonly"
                value={`${data.parentAdmin.displayName} (@${data.parentAdmin.username})`}
                readOnly
                disabled
              />
              <p className="text-[11px] text-[var(--text-secondary)]">
                Automatically derived from your verified hierarchy. Cannot be altered.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="return-remarks">
                Remarks {data.policy.remarksRequired ? '*' : '(Optional)'}
              </Label>
              <Textarea
                id="return-remarks"
                rows={3}
                maxLength={500}
                placeholder="Add return note or session context..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                required={data.policy.remarksRequired}
                disabled={blockedByPolicy}
              />
              <p className="text-[11px] text-[var(--text-secondary)]">
                {data.policy.remarksRequired
                  ? 'Required by active configuration.'
                  : 'Optional context for your administrator.'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="return-attachment">
                Photo Attachment {data.policy.attachmentRequired ? '(Required)' : '(Optional)'}
              </Label>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {data.policy.storageConfigured
                  ? `JPEG, PNG, or WebP up to ${(data.policy.maxAttachmentSizeBytes / (1024 * 1024)).toFixed(1)} MB.`
                  : 'Private object storage is unconfigured; optional attachments are unavailable.'}
              </p>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="return-attachment"
                    type="file"
                    accept={data.policy.allowedImageFormats.join(',')}
                    disabled={
                      blockedByPolicy || !data.policy.storageConfigured || uploadingImage
                    }
                    onChange={(e) => void handleFileChange(e.target.files?.[0])}
                    className="block w-full max-w-xs text-xs text-[var(--text-secondary)] file:mr-3 file:rounded-[var(--radius-sm)] file:border file:border-[var(--border-subtle)] file:bg-[var(--bg-surface-muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium"
                  />
                  {(previewUrl || stagedAttachment) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleRemoveAttachment()}
                      disabled={uploadingImage}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Attachment
                    </Button>
                  )}
                </div>

                {uploadingImage && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Validating and uploading image to private storage...
                  </div>
                )}

                {uploadError && (
                  <p className="text-xs text-[var(--status-danger-fg)]">{uploadError}</p>
                )}

                {previewUrl && (
                  <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-2">
                    <img
                      src={previewUrl}
                      alt="Selected coin return attachment preview"
                      className="max-h-56 w-full rounded-[var(--radius-sm)] object-contain"
                    />
                    {stagedAttachment && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                        <ImagePlus className="h-3.5 w-3.5 text-[var(--status-success-fg)]" />
                        Verified {stagedAttachment.mimeType} ({stagedAttachment.width}x
                        {stagedAttachment.height} px)
                        {stagedAttachment.exifStripped && ' • EXIF stripped'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="submit"
                disabled={
                  blockedByPolicy ||
                  uploadingImage ||
                  submitMutation.isPending ||
                  parsedAmount === null ||
                  !affordability.canProceed ||
                  (data.policy.attachmentRequired && !stagedAttachment)
                }
              >
                {affordability.isChecking
                  ? 'Checking balance…'
                  : submitMutation.isPending
                    ? 'Submitting...'
                    : 'Submit Coin Return Request'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
