import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Coins,
  Copy,
  Gamepad2,
  KeyRound,
  ShieldOff,
  UserCheck,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import {
  resetPlayerPasswordSchema,
  suspendAccountSchema,
  updatePlayerProfileSchema,
  type ResetPlayerPasswordInput,
  type SuspendAccountInput,
  type UpdatePlayerProfileInput,
} from '@caseno/validation';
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
import { Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { PasswordInput } from '@/components/ui/password-input';
import { Input, Label } from '@/components/ui/primitives';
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
  useActivateAdminPlayerMutation,
  useAdminPlayerDetailQuery,
  useAdminPlayerGameHistoryQuery,
  useResetAdminPlayerPasswordMutation,
  useRevokeAdminPlayerSessionsMutation,
  useSuspendAdminPlayerMutation,
  useUpdateAdminPlayerProfileMutation,
} from '@/hooks/useAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function AdminPlayerDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const pushToast = useAppStore((s) => s.pushToast);
  const gameHistoryQuery = useAdminPlayerGameHistoryQuery(id, { page: 1, pageSize: 10 });

  const detailQuery = useAdminPlayerDetailQuery(id);
  const updateProfileMutation = useUpdateAdminPlayerProfileMutation(id);
  const suspendMutation = useSuspendAdminPlayerMutation(id);
  const activateMutation = useActivateAdminPlayerMutation(id);
  const resetPwMutation = useResetAdminPlayerPasswordMutation(id);
  const revokeSessionsMutation = useRevokeAdminPlayerSessionsMutation(id);

  const [editOpen, setEditOpen] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [activateOpen, setActivateOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [resetPwOpen, setResetPwOpen] = useState(false);
  const [generatedPwOnce, setGeneratedPwOnce] = useState<string | null>(null);

  const profileForm = useForm<UpdatePlayerProfileInput>({
    resolver: zodResolver(updatePlayerProfileSchema),
  });
  const suspendForm = useForm<SuspendAccountInput>({
    resolver: zodResolver(suspendAccountSchema),
    defaultValues: { reason: '' },
  });
  const resetPwForm = useForm<ResetPlayerPasswordInput>({
    resolver: zodResolver(resetPlayerPasswordSchema),
    defaultValues: {
      generateTemporaryPassword: true,
      temporaryPassword: '',
      confirmPassword: '',
    },
  });

  const generateResetPw = resetPwForm.watch('generateTemporaryPassword');

  useEffect(() => {
    if (detailQuery.data) {
      profileForm.reset({
        displayName: detailQuery.data.displayName,
        email: detailQuery.data.email ?? '',
        mobileNumber: detailQuery.data.mobileNumber ?? '',
        adminNotes: detailQuery.data.adminNotes ?? '',
      });
    }
  }, [detailQuery.data, profileForm]);

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading Player details..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Player Unavailable"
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button asChild size="sm" variant="ghost" className="-ml-2">
            <Link to="/admin/players">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Players
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold">{player.displayName}</h1>
            <AccountStatusBadge status={player.effectiveStatus} />
            {player.mustChangePassword && (
              <Badge variant="warning">Must Change Password</Badge>
            )}
          </div>
          <p className="font-mono text-xs text-[var(--text-muted)]">
            @{player.username} • ID {player.id}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
            Edit Profile
          </Button>
          <Button size="sm" variant="outline" onClick={() => setResetPwOpen(true)}>
            <KeyRound className="h-3.5 w-3.5" />
            Reset Password
          </Button>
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
            <CardTitle>Player Account Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Email</p>
              <p>{player.email ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Mobile Number</p>
              <p>{player.mobileNumber ?? '—'}</p>
            </div>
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
              <p className="text-xs text-[var(--text-muted)]">Last Login</p>
              <p>
                {player.lastLoginAt
                  ? new Date(player.lastLoginAt).toLocaleString()
                  : 'Never'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Created</p>
              <p>{new Date(player.createdAt).toLocaleString()}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-[var(--text-muted)]">Administrative Notes</p>
              <p className="whitespace-pre-wrap text-[var(--text-secondary)]">
                {player.adminNotes ?? 'No notes recorded.'}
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

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-[var(--accent-primary)]" />
                Virtual Coins & Returns
              </CardTitle>
              <CardDescription>
                Manage player coin allocations and return requests
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
              <Link to="/admin/coins" className="font-medium text-[var(--accent-primary)] hover:underline">
                Open Coin Allocations
              </Link>
              <Link to="/admin/coin-returns" className="font-medium text-[var(--accent-primary)] hover:underline">
                Open Return Queue
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gamepad2 className="h-4 w-4 text-[var(--accent-primary)]" />
                Recent Game Sessions (Read-Only)
              </CardTitle>
              <CardDescription>
                Live Phase 8 free-play game activity & score validation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {gameHistoryQuery.isLoading ? (
                <p className="text-[var(--text-secondary)]">Loading sessions...</p>
              ) : !gameHistoryQuery.data?.items.length ? (
                <p className="text-[var(--text-secondary)]">
                  No free-play sessions recorded yet for this Player.
                </p>
              ) : (
                <div className="space-y-2">
                  {gameHistoryQuery.data.items.map((sess) => (
                    <div
                      key={sess.sessionId}
                      className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1.5"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{sess.gameName}</p>
                        <p className="text-[11px] capitalize text-[var(--text-muted)]">
                          {sess.difficulty} • {sess.status}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-semibold text-[var(--text-primary)]">
                          {sess.score !== null ? sess.score : '—'}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {sess.validationStatus}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Permitted Audit History</CardTitle>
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
                  <TableHead>Timestamp</TableHead>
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

      {/* Edit Profile Modal */}
      <Modal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Player Profile"
        description="Update permitted profile fields only. Role and parent assignment cannot be changed."
      >
        <form
          onSubmit={profileForm.handleSubmit(async (values) => {
            await updateProfileMutation.mutateAsync(values);
            pushToast({ title: 'Player profile updated', variant: 'success' });
            setEditOpen(false);
          })}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1">
            <Label htmlFor="edit-p-name">Display Name</Label>
            <Input id="edit-p-name" {...profileForm.register('displayName')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-p-email">Email</Label>
            <Input id="edit-p-email" type="email" {...profileForm.register('email')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-p-mobile">Mobile Number</Label>
            <Input id="edit-p-mobile" {...profileForm.register('mobileNumber')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-p-notes">Administrative Notes</Label>
            <Textarea id="edit-p-notes" {...profileForm.register('adminNotes')} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateProfileMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Suspend Player Modal */}
      <Modal
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title="Suspend Player Account"
        description="Suspending this Player immediately revokes their active sessions and blocks new logins."
      >
        <form
          onSubmit={suspendForm.handleSubmit(async (values) => {
            await suspendMutation.mutateAsync(values.reason);
            pushToast({ title: 'Player suspended', variant: 'warning' });
            suspendForm.reset();
            setSuspendOpen(false);
          })}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1">
            <Label htmlFor="suspend-p-reason">Suspension Reason</Label>
            <Textarea id="suspend-p-reason" {...suspendForm.register('reason')} />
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

      {/* Reset Temporary Password Modal */}
      <Modal
        open={resetPwOpen}
        onOpenChange={(open) => {
          setResetPwOpen(open);
          if (!open) {
            setGeneratedPwOnce(null);
            resetPwForm.reset();
          }
        }}
        title="Reset Player Temporary Password"
        description="Existing Player sessions will be revoked and password change will be required on next login."
      >
        {generatedPwOnce ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Copy this temporary password now. It will not be shown again:
            </p>
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 font-mono text-sm">
              <span className="break-all">{generatedPwOnce}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(generatedPwOnce);
                  pushToast({ title: 'Temporary password copied', variant: 'success' });
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
            </div>
            <Button className="w-full" onClick={() => setResetPwOpen(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form
            onSubmit={resetPwForm.handleSubmit(async (values) => {
              const res = await resetPwMutation.mutateAsync(values);
              pushToast({
                title: 'Temporary password reset',
                description: `${res.revokedSessionsCount} session(s) revoked.`,
                variant: 'success',
              });
              if (res.generatedTemporaryPassword) {
                setGeneratedPwOnce(res.generatedTemporaryPassword);
              } else {
                setResetPwOpen(false);
                resetPwForm.reset();
              }
            })}
            className="space-y-3.5"
            noValidate
          >
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs">
              <input
                id="reset-p-gen"
                type="checkbox"
                {...resetPwForm.register('generateTemporaryPassword')}
              />
              <Label htmlFor="reset-p-gen" className="cursor-pointer text-xs">
                Generate random temporary password (displayed once)
              </Label>
            </div>

            {!generateResetPw && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="reset-p-pw">New Temporary Password</Label>
                  <PasswordInput
                    id="reset-p-pw"
                    {...resetPwForm.register('temporaryPassword')}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="reset-p-confirm">Confirm Password</Label>
                  <PasswordInput
                    id="reset-p-confirm"
                    {...resetPwForm.register('confirmPassword')}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetPwOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resetPwMutation.isPending}>
                Reset Password
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={activateOpen}
        onOpenChange={setActivateOpen}
        title="Reactivate Player Account"
        description="Restores this Player's account status to Active."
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
