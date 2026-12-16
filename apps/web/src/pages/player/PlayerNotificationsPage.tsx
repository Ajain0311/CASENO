import { useState } from 'react';
import { ArrowUpRight, Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { ListNotificationsQuery } from '@caseno/validation';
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
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsListQuery,
} from '@/hooks/useNotifications';
import { ApiClientError } from '@/services/api-client';

export function PlayerNotificationsPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<Partial<ListNotificationsQuery>>({
    page: 1,
    pageSize: 20,
    unreadOnly: false,
  });

  const listQuery = useNotificationsListQuery(filters, true);
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();

  const unreadCount = listQuery.data?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
            Notification Center
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Authorized notifications for your virtual point transfers and coin return statuses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              aria-label="Filter notifications"
              value={filters.unreadOnly ? 'unread' : 'all'}
              onChange={(e) =>
                setFilters({
                  page: 1,
                  pageSize: 20,
                  unreadOnly: e.target.value === 'unread',
                })
              }
            >
              <option value="all">All Notifications</option>
              <option value="unread">Unread Only</option>
            </Select>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={unreadCount === 0 || markAllMutation.isPending}
            onClick={() => void markAllMutation.mutateAsync()}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read ({unreadCount})
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-[var(--player-accent-electric)]" />
            Inbox
          </CardTitle>
          <CardDescription>
            Click any notification to mark it read and open its associated record.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {listQuery.isLoading ? (
            <LoadingState message="Loading notifications..." />
          ) : listQuery.isError || !listQuery.data ? (
            <ErrorState
              title="Notifications Unavailable"
              message={
                listQuery.error instanceof ApiClientError
                  ? listQuery.error.message
                  : 'Unable to load notifications.'
              }
              onRetry={() => void listQuery.refetch()}
            />
          ) : listQuery.data.items.length === 0 ? (
            <EmptyState
              title="All caught up"
              description="You have no notifications matching this filter."
            />
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5">
                {listQuery.data.items.map((item) => (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border p-3.5 sm:flex-row sm:items-center ${
                      item.isRead
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                        : 'border-[var(--player-accent-electric)] bg-[var(--player-surface-interactive)]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={item.isRead ? 'neutral' : 'success'}>
                          {item.isRead ? 'Read' : 'Unread'}
                        </Badge>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.message}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {!item.isRead && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={markReadMutation.isPending}
                          onClick={() => void markReadMutation.mutateAsync(item.id)}
                        >
                          Mark Read
                        </Button>
                      )}
                      {item.actionUrl && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            if (!item.isRead) {
                              await markReadMutation.mutateAsync(item.id);
                            }
                            navigate(item.actionUrl!);
                          }}
                        >
                          View
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {listQuery.data.pagination && (
                <Pagination
                  pagination={listQuery.data.pagination}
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
