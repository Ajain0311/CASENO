import { useState } from 'react';
import { ArrowLeft, Laptop, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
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
import {
  getRoleHomePath,
  useCurrentUser,
  useRevokeSessionMutation,
  useSessionsQuery,
} from '@/hooks/useAuth';
import { AppShell } from '@/layouts/AppShell';
import { useAppStore } from '@/stores/useAppStore';

export function SessionsPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const { data: authData } = useCurrentUser();
  const sessionsQuery = useSessionsQuery();
  const revokeMutation = useRevokeSessionMutation();
  const [confirmSessionId, setConfirmSessionId] = useState<string | null>(null);

  const handleConfirmRevoke = async () => {
    if (!confirmSessionId) return;
    const res = await revokeMutation.mutateAsync(confirmSessionId);
    setConfirmSessionId(null);
    if (res.revokedCurrentSession) {
      navigate('/login', { replace: true });
      return;
    }
    pushToast({ title: 'Session revoked', variant: 'success' });
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Active Sessions</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Database-backed sessions currently active for your account.
            </p>
          </div>
          {authData && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(getRoleHomePath(authData.user.role))}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Workspace
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-[var(--accent-primary)]" />
              Session Registry
            </CardTitle>
            <CardDescription>
              Revoking a session immediately invalidates its authentication cookie.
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
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs">
                            {session.id.slice(0, 8)}...
                          </span>
                          {session.isCurrent && <Badge variant="success">Current</Badge>}
                          {session.mfaVerified && <Badge variant="neutral">MFA</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {session.ipAddress ?? 'Unknown'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(session.lastActivityAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(session.expiresAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmSessionId(session.id)}
                          disabled={revokeMutation.isPending}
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
      </div>

      <ConfirmDialog
        open={confirmSessionId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmSessionId(null);
        }}
        title="Revoke Session"
        description="Are you sure you want to revoke this session? That browser will be signed out immediately."
        confirmLabel="Revoke Session"
        variant="danger"
        onConfirm={() => void handleConfirmRevoke()}
      />
    </AppShell>
  );
}
