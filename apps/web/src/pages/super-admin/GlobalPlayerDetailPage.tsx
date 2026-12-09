import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Coins, ShieldOff, UserCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { suspendAccountSchema, type SuspendAccountInput } from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Label } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { AccountStatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useActivatePlayerMutation,
  useGlobalPlayerDetailQuery,
  useRevokePlayerSessionsMutation,
  useSuspendPlayerMutation,
} from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function GlobalPlayerDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const pushToast = useAppStore((s) => s.pushToast);

  const detailQuery = useGlobalPlayerDetailQuery(id);
  const suspendMutation = useSuspendPlayerMutation(id);
  const activateMutation = useActivatePlayerMutation(id);
  const revokeSessionsMutation = useRevokePlayerSessionsMutation(id);

  const [suspendOpen, setSuspendOpen] = useState(false);
  const [activateOpen, setActivateOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const suspendForm = useForm<SuspendAccountInput>({
    resolver: zodResolver(suspendAccountSchema),
    defaultValues: { reason: '' },
  });

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading Player details..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Player Details Unavailable"
        message={
          detailQuery.error instanceof ApiClientError
            ? detailQuery.error.message
            : 'Unable to load Player details.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const player = detailQuery.data;

  const handleSuspend = async (values: SuspendAccountInput) => {
    await suspendMutation.mutateAsync(values.reason);
    pushToast({ title: 'Player suspended', variant: 'warning' });
    suspendForm.reset();
    setSuspendOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button asChild size="sm" variant="ghost" className="-ml-2">
            <Link to="/super-admin/players">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Players
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold">{player.displayName}</h1>
            <AccountStatusBadge status={player.effectiveStatus} />
          </div>
          <p className="font-mono text-xs text-[var(--text-muted)]">
            @{player.username} • ID {player.id}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setRevokeOpen(true)}>
            Revoke Sessions ({player.activeSessionsCount})
          </Button>
          {player.status === 'ACTIVE' ? (
            <Button size="sm" variant="danger" onClick={() => setSuspendOpen(true)}>
              <ShieldOff className="h-3.5 w-3.5" />
              Suspend Player
            </Button>
          ) : (
            <Button size="sm" onClick={() => setActivateOpen(true)}>
              <UserCheck className="h-3.5 w-3.5" />
              Activate Player
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Verified Account & Hierarchy</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Individual Status</p>
              <div className="mt-1">
                <AccountStatusBadge status={player.status} />
              </div>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Effective Status</p>
              <div className="mt-1">
                <AccountStatusBadge status={player.effectiveStatus} />
              </div>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Verified Parent Admin</p>
              {player.parentAdmin ? (
                <Link
                  to={`/super-admin/admins/${player.parentAdmin.id}`}
                  className="font-medium hover:underline"
                >
                  {player.parentAdmin.displayName} (@{player.parentAdmin.username})
                </Link>
              ) : (
                <p className="text-[var(--text-muted)]">Unlinked</p>
              )}
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Last Login</p>
              <p>
                {player.lastLoginAt
                  ? new Date(player.lastLoginAt).toLocaleString()
                  : 'Never'}
              </p>
            </div>
            {player.suspendedReason && (
              <div className="rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] p-3 sm:col-span-2">
                <p className="text-xs font-semibold text-[var(--status-danger)]">
                  Suspension Reason
                </p>
                <p className="mt-1 text-xs">{player.suspendedReason}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-[var(--accent-primary)]" />
              Virtual Coin Wallet
            </CardTitle>
            <CardDescription>
              Double-entry ledger &amp; return monitoring
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-sm text-[var(--text-secondary)]">
            <Link to="/super-admin/coins" className="font-medium text-[var(--accent-primary)] hover:underline">
              Inspect Wallets &amp; Ledger
            </Link>
            <Link to="/super-admin/coin-returns" className="font-medium text-[var(--accent-primary)] hover:underline">
              Inspect Coin Returns
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Audit History</CardTitle>
        </CardHeader>
        <CardContent>
          {player.recentAuditLogs.length === 0 ? (
            <EmptyState title="No audit logs for this Player" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {player.recentAuditLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs">{log.action}</TableCell>
                    <TableCell className="text-xs">
                      {log.actorUsername ?? 'System'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.ipAddress ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {new Date(log.createdAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Modal
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title="Suspend Player Account"
        description="Active sessions for this Player will be revoked immediately."
      >
        <form
          onSubmit={suspendForm.handleSubmit(handleSuspend)}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1">
            <Label htmlFor="player-suspend-reason">Suspension Reason</Label>
            <Textarea id="player-suspend-reason" {...suspendForm.register('reason')} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSuspendOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={suspendMutation.isPending}>
              Confirm Suspension
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={activateOpen}
        onOpenChange={setActivateOpen}
        title="Reactivate Player Account"
        description="Restores this Player's individual account status to Active (still subject to parent Admin status)."
        confirmLabel="Activate Player"
        onConfirm={async () => {
          await activateMutation.mutateAsync();
          pushToast({ title: 'Player reactivated', variant: 'success' });
        }}
      />

      <ConfirmDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        title="Revoke Player Sessions"
        description="Immediately signs out all active sessions for this Player."
        confirmLabel="Revoke Sessions"
        variant="danger"
        onConfirm={async () => {
          const res = await revokeSessionsMutation.mutateAsync();
          pushToast({
            title: 'Sessions revoked',
            description: `${res.revokedCount} session(s) revoked.`,
            variant: 'success',
          });
        }}
      />
    </div>
  );
}
