import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsListQuery,
  useUnreadNotificationCountQuery,
} from '@/hooks/useNotifications';

export function NotificationBell({ viewAllHref }: { viewAllHref?: string } = {}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const unreadQuery = useUnreadNotificationCountQuery(true);
  const listQuery = useNotificationsListQuery({ page: 1, pageSize: 15 }, open);
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();

  const unreadCount = unreadQuery.data?.unreadCount ?? 0;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="Open notifications"
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--status-danger-button)] px-1 text-[10px] font-bold text-[var(--status-danger-button-fg)]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Notifications"
        description="Updates on your virtual coin return requests and account activity."
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-secondary)]">
              {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              {viewAllHref && (
                <Button asChild variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  <Link to={viewAllHref}>View all</Link>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={unreadCount === 0 || markAllMutation.isPending}
                onClick={() => void markAllMutation.mutateAsync()}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </Button>
            </div>
          </div>

          {listQuery.isLoading ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              Loading notifications...
            </p>
          ) : !listQuery.data || listQuery.data.items.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              No notifications yet.
            </p>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {listQuery.data.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={async () => {
                    if (!item.isRead) {
                      await markReadMutation.mutateAsync(item.id);
                    }
                    setOpen(false);
                    if (item.actionUrl) {
                      navigate(item.actionUrl);
                    }
                  }}
                  className={`w-full rounded-[var(--radius-md)] border p-3 text-left transition ${
                    item.isRead
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                      : 'border-[var(--accent-primary)] bg-[var(--bg-surface-muted)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {item.message}
                  </p>
                  <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
