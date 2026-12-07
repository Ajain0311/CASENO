import type { CoinReturnStatusHistoryDto } from '@caseno/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ReturnStatusBadge } from './ReturnStatusBadge';

export function ReturnTimelineCard({
  history,
}: {
  history: CoinReturnStatusHistoryDto[];
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Request Lifecycle Timeline</CardTitle>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No status transitions recorded.
          </p>
        ) : (
          <ol className="space-y-3 border-l border-[var(--border-subtle)] pl-4">
            {history.map((entry) => (
              <li key={entry.id} className="relative space-y-1 text-xs">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
                <div className="flex flex-wrap items-center gap-2">
                  <ReturnStatusBadge status={entry.toStatus} />
                  {entry.fromStatus && (
                    <span className="text-[var(--text-muted)]">
                      from {entry.fromStatus}
                    </span>
                  )}
                  <span className="text-[var(--text-secondary)]">
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </div>
                {entry.actorUsername && (
                  <p className="text-[var(--text-secondary)]">
                    Actor: <span className="font-medium">@{entry.actorUsername}</span>
                  </p>
                )}
                {entry.reason && (
                  <p className="text-[var(--text-primary)]">{entry.reason}</p>
                )}
                {entry.transactionId && (
                  <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                    Ledger Tx ID: {entry.transactionId}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
