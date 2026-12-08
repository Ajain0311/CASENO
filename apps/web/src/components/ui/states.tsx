import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { Button } from './button';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
      <p className="text-sm text-[var(--text-secondary)]">{message}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load the requested data.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] px-6 py-8 text-center"
    >
      <AlertTriangle className="h-6 w-6 text-[var(--status-danger)]" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
        <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title = 'No records available',
  description = 'No items match the current view or filters.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <Inbox className="h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
      <p className="text-sm font-medium text-[var(--text-primary)]">{title}</p>
      <p className="max-w-md text-xs text-[var(--text-secondary)]">{description}</p>
    </div>
  );
}
