import { useState } from 'react';
import { KeyRound, Laptop, Shield, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import {
  useCurrentUser,
  useRevokeSessionMutation,
  useSessionsQuery,
} from '@/hooks/useAuth';
import { useAppStore } from '@/stores/useAppStore';

export function AdminSecurityPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const { data: authData } = useCurrentUser();
  const sessionsQuery = useSessionsQuery();
  const activityQuery = useAdminActivityQuery({
    page: 1,
    pageSize: 10,
    action: 'AUTH_',
  });
  const revokeMutation = useRevokeSessionMutation();
  const [confirmSessionId, setConfirmSessionId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Account Security</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage your active database-backed sessions, password security, and login
            history.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/change-password">
            <KeyRound className="h-3.5 w-3.5" />
            Change Password
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--accent-primary)]" />
            Security Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Username</p>
            <p className="font-mono">@{authData?.user.username}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Account Status</p>
            <Badge variant="success">{authData?.user.status}</Badge>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Last Login</p>
            <p>
              {authData?.user.lastLoginAt
                ? new Date(authData.user.lastLoginAt).toLocaleString()
                : 'Current session'}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-[var(--accent-primary)]" />
            Active Sessions
          </CardTitle>
          <CardDescription>
            Revoking a session immediately invalidates its HTTP-only cookie.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessionsQuery.isLoading ? (
            <LoadingState message="Loading active sessions..." />
          ) : sessionsQuery.isError ? (
            <ErrorState
              message="Unable to load active sessions."
              onRetry={() => void sessionsQuery.refetch()}
            />
          ) : !sessionsQuery.data || sessionsQuery.data.length === 0 ? (
            <EmptyState title="No active sessions" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Last Active</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessionsQuery.data.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="font-mono text-xs">
                      {session.id.slice(0, 8)}...{' '}
                      {session.isCurrent && <Badge variant="success">Current</Badge>}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {session.ipAddress ?? 'Unknown'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {new Date(session.lastActivityAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-xs">
                      {new Date(session.expiresAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmSessionId(session.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Login & Security Events</CardTitle>
        </CardHeader>
        <CardContent>
          {activityQuery.isLoading ? (
            <LoadingState message="Loading recent login events..." />
          ) : !activityQuery.data || activityQuery.data.items.length === 0 ? (
            <EmptyState title="No recent security events" />
          ) : (
            <div className="space-y-2 text-xs">
              {activityQuery.data.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-3 py-2"
                >
                  <span className="font-mono">{item.action}</span>
                  <span className="text-[var(--text-secondary)]">
                    {item.ipAddress ?? '—'} • {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmSessionId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmSessionId(null);
        }}
        title="Revoke Session"
        description="Are you sure you want to revoke this session?"
        confirmLabel="Revoke Session"
        variant="danger"
        onConfirm={async () => {
          if (!confirmSessionId) return;
          const res = await revokeMutation.mutateAsync(confirmSessionId);
          setConfirmSessionId(null);
          if (res.revokedCurrentSession) {
            navigate('/login', { replace: true });
            return;
          }
          pushToast({ title: 'Session revoked', variant: 'success' });
        }}
      />
    </div>
  );
}
