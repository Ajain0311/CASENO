import { useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import type { ListAdminActivityQuery } from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { useAdminActivityQuery } from '@/hooks/useAdmin';
import { ApiClientError } from '@/services/api-client';

export function AdminActivityPage() {
  const [filters, setFilters] = useState<Partial<ListAdminActivityQuery>>({
    page: 1,
    pageSize: 25,
  });
  const [actionInput, setActionInput] = useState('');
  const [dateFromInput, setDateFromInput] = useState('');
  const [dateToInput, setDateToInput] = useState('');

  const query = useAdminActivityQuery(filters);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters({
      page: 1,
      pageSize: 25,
      action: actionInput.trim() || undefined,
      dateFrom: dateFromInput ? new Date(dateFromInput).toISOString() : undefined,
      dateTo: dateToInput ? new Date(dateToInput).toISOString() : undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Activity History</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Read-only audit records scoped strictly to your account and assigned Players.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ScrollText className="h-4 w-4 text-[var(--accent-primary)]" />
            Filter Activity
          </CardTitle>
          <CardDescription>
            Historical audit entries cannot be modified or deleted.
          </CardDescription>

          <form onSubmit={handleApply} className="grid gap-3 pt-2 md:grid-cols-4">
            <Input
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
              placeholder="Action (e.g. PLAYER_)"
            />
            <div>
              <Label htmlFor="admin-act-from" className="sr-only">
                From
              </Label>
              <Input
                id="admin-act-from"
                type="date"
                value={dateFromInput}
                onChange={(e) => setDateFromInput(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="admin-act-to" className="sr-only">
                To
              </Label>
              <Input
                id="admin-act-to"
                type="date"
                value={dateToInput}
                onChange={(e) => setDateToInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-3.5 w-3.5" />
              Filter
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {query.isLoading ? (
            <LoadingState message="Loading scoped activity..." />
          ) : query.isError ? (
            <ErrorState
              title="Activity Unavailable"
              message={
                query.error instanceof ApiClientError
                  ? query.error.message
                  : 'Database or API unavailable.'
              }
              onRetry={() => void query.refetch()}
            />
          ) : !query.data || query.data.items.length === 0 ? (
            <EmptyState title="No activity records found" />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs">{item.action}</TableCell>
                      <TableCell className="text-xs">
                        {item.actorUsername ?? 'System'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {item.targetType}
                        {item.targetId ? `:${item.targetId.slice(0, 14)}` : ''}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.ipAddress ?? '—'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(item.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Pagination
                pagination={query.data.pagination}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
