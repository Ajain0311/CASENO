import { useState } from 'react';
import { Eye, ScrollText, Search } from 'lucide-react';
import type { ListAuditLogsQuery } from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
  useAuditLogDetailQuery,
  useAuditLogsQuery,
} from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';

export function AuditLogsPage() {
  const [filters, setFilters] = useState<Partial<ListAuditLogsQuery>>({
    page: 1,
    pageSize: 25,
  });
  const [actionInput, setActionInput] = useState('');
  const [targetTypeInput, setTargetTypeInput] = useState('');
  const [requestIdInput, setRequestIdInput] = useState('');
  const [dateFromInput, setDateFromInput] = useState('');
  const [dateToInput, setDateToInput] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const logsQuery = useAuditLogsQuery(filters);
  const detailQuery = useAuditLogDetailQuery(selectedId);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters({
      page: 1,
      pageSize: 25,
      action: actionInput.trim() || undefined,
      targetType: targetTypeInput.trim() || undefined,
      requestId: requestIdInput.trim() || undefined,
      dateFrom: dateFromInput ? new Date(dateFromInput).toISOString() : undefined,
      dateTo: dateToInput ? new Date(dateToInput).toISOString() : undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">Audit Logs</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Read-only append-only administrative and security audit trail. Historical entries
          cannot be edited or deleted through application APIs.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ScrollText className="h-4 w-4 text-[var(--accent-primary)]" />
            Filter Audit Trail
          </CardTitle>
          <CardDescription>
            Filter by action, target type, request correlation ID, or date window.
          </CardDescription>

          <form onSubmit={handleApply} className="grid gap-3 pt-2 md:grid-cols-6">
            <Input
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
              placeholder="Action (e.g. ADMIN_)"
            />
            <Input
              value={targetTypeInput}
              onChange={(e) => setTargetTypeInput(e.target.value)}
              placeholder="Target (e.g. user)"
            />
            <Input
              value={requestIdInput}
              onChange={(e) => setRequestIdInput(e.target.value)}
              placeholder="Request ID"
            />
            <div>
              <Label htmlFor="audit-from" className="sr-only">
                From Date
              </Label>
              <Input
                id="audit-from"
                type="date"
                value={dateFromInput}
                onChange={(e) => setDateFromInput(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="audit-to" className="sr-only">
                To Date
              </Label>
              <Input
                id="audit-to"
                type="date"
                value={dateToInput}
                onChange={(e) => setDateToInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-3.5 w-3.5" />
              Search
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {logsQuery.isLoading ? (
            <LoadingState message="Loading audit logs..." />
          ) : logsQuery.isError ? (
            <ErrorState
              title="Audit Logs Unavailable"
              message={
                logsQuery.error instanceof ApiClientError
                  ? logsQuery.error.message
                  : 'Database or API unavailable.'
              }
              onRetry={() => void logsQuery.refetch()}
            />
          ) : !logsQuery.data || logsQuery.data.items.length === 0 ? (
            <EmptyState title="No matching audit records" />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Request ID</TableHead>
                    <TableHead>Timestamp</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logsQuery.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs">{item.action}</TableCell>
                      <TableCell className="text-xs">
                        {item.actorUsername ?? 'System'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {item.targetType}
                        {item.targetId ? `:${item.targetId.slice(0, 14)}` : ''}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[var(--text-muted)]">
                        {item.requestId ? `${item.requestId.slice(0, 12)}...` : '—'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(item.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedId(item.id)}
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
                pagination={logsQuery.data.pagination}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        title="Audit Log Record"
        description="Read-only sanitized audit payload."
        maxWidthClass="max-w-2xl"
      >
        {detailQuery.isLoading ? (
          <LoadingState message="Loading audit record..." />
        ) : detailQuery.isError || !detailQuery.data ? (
          <ErrorState message="Unable to load audit log detail." />
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[var(--text-muted)]">Action</p>
                <p className="font-mono font-medium">{detailQuery.data.action}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Actor</p>
                <p>{detailQuery.data.actorUsername ?? 'System'}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Target</p>
                <p className="font-mono">
                  {detailQuery.data.targetType} ({detailQuery.data.targetId ?? '—'})
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Request ID</p>
                <p className="font-mono">{detailQuery.data.requestId ?? '—'}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">IP Address</p>
                <p className="font-mono">{detailQuery.data.ipAddress ?? '—'}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Timestamp</p>
                <p>{new Date(detailQuery.data.createdAt).toLocaleString()}</p>
              </div>
            </div>
            <div>
              <p className="mb-1 text-[var(--text-muted)]">Sanitized Metadata</p>
              <pre className="max-h-60 overflow-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 font-mono text-[11px]">
                {JSON.stringify(detailQuery.data.metadata ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
