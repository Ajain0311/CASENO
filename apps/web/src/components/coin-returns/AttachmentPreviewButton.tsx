import { useState } from 'react';
import { Image as ImageIcon, Loader2, ShieldAlert } from 'lucide-react';
import type { AttachmentDto, SignedAttachmentAccessDto } from '@caseno/shared';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { ApiClientError } from '@/services/api-client';
import { fetchAuthorizedAttachmentAccess } from '@/services/coin-returns.service';

export function AttachmentPreviewButton({
  attachment,
}: {
  attachment: AttachmentDto | null;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [accessData, setAccessData] = useState<SignedAttachmentAccessDto | null>(null);

  if (!attachment) {
    return (
      <span className="text-xs text-[var(--text-muted)]">No attachment</span>
    );
  }

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    setErrorMsg(null);
    setAccessData(null);
    try {
      const data = await fetchAuthorizedAttachmentAccess(attachment.id);
      setAccessData(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to authorize private attachment access.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void handleOpen()}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        View Attachment
      </Button>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Private Attachment Preview"
        description={`${attachment.originalFilename} (${attachment.mimeType}, ${(attachment.byteSize / 1024).toFixed(1)} KB)`}
      >
        <div className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Authorizing short-lived private access URL...
            </div>
          ) : errorMsg ? (
            <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-fg)]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-medium">Attachment Access Unavailable</p>
                <p>{errorMsg}</p>
              </div>
            </div>
          ) : accessData ? (
            <div className="space-y-2">
              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]">
                <img
                  src={accessData.url}
                  alt={accessData.originalFilename}
                  className="max-h-96 w-full object-contain"
                />
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Short-lived signed link expires at{' '}
                {new Date(accessData.expiresAt).toLocaleTimeString()}.
                {attachment.exifStripped && ' Image metadata stripped.'}
              </p>
            </div>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
