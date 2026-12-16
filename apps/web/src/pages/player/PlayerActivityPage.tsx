import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ListPlayerActivityQuery } from '@caseno/validation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select } from '@/components/ui/form-controls';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { usePlayerActivityQuery } from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerActivityPage() {
  const [filters, setFilters] = useState<Partial<ListPlayerActivityQuery>>({
    page: 1,
    pageSize: 20,
  });

  const activityQuery = usePlayerActivityQuery(filters);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
            Account & Activity History
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Unified log of account security, virtual point transfers, coin returns, and notifications.
          </p>
        </div>
        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter activity category"
            value={filters.kind ?? ''}
            onChange={(e) =>
              setFilters({
                page: 1,
                pageSize: 20,
                kind: (e.target.value || undefined) as ListPlayerActivityQuery['kind'],
              })
            }
          >
            <option value="">All Activity Types</option>
            <option value="WALLET_TRANSACTION">Virtual Point Movements</option>
            <option value="COIN_RETURN">Coin Returns</option>
            <option value="SECURITY">Account & Security</option>
            <option value="NOTIFICATION">Notifications</option>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Timeline</CardTitle>
          <CardDescription>
            Security events, virtual coin movements, return requests, and server-authoritative game activity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activityQuery.isLoading ? (
            <LoadingState message="Loading your activity..." />
          ) : activityQuery.isError || !activityQuery.data ? (
            <ErrorState
              title="Activity Unavailable"
              message={
                activityQuery.error instanceof ApiClientError
                  ? activityQuery.error.message
                  : 'Unable to load activity history.'
              }
              onRetry={() => void activityQuery.refetch()}
            />
          ) : activityQuery.data.items.length === 0 ? (
            <EmptyState
              title="No activity recorded yet"
              description="Allocations, coin return submissions, notifications, and login events will appear here."
            />
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5">
                {activityQuery.data.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="neutral">
                          {item.kind.replace(/_/g, ' ')}
                        </Badge>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </span>
                        {item.statusLabel && (
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            • {item.statusLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.description}
                      </p>
                      <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                        {item.referenceCode && (
                          <span className="font-mono">Ref: {item.referenceCode}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      {item.amount && (
                        <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {item.amount.startsWith('+') || item.amount.startsWith('-')
                            ? `${item.amount.charAt(0)}${formatCoinAmount(item.amount.slice(1))} VC`
                            : `${formatCoinAmount(item.amount)} VC`}
                        </span>
                      )}
                      {item.actionUrl && (
                        <Button asChild size="sm" variant="ghost">
                          <Link to={item.actionUrl}>
                            Open
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {activityQuery.data.pagination && (
                <Pagination
                  pagination={activityQuery.data.pagination}
                  onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
