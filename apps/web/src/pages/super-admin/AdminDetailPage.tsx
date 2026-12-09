import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Coins, Copy, KeyRound, ShieldOff, UserCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import {
  resetAdminPasswordSchema,
  suspendAccountSchema,
  updateAdminProfileSchema,
  type ResetAdminPasswordInput,
  type SuspendAccountInput,
  type UpdateAdminProfileInput,
} from '@caseno/validation';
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
  useActivateAdminMutation,
  useAdminDetailQuery,
  useResetAdminPasswordMutation,
  useRevokeAdminSessionsMutation,
  useSuspendAdminMutation,
  useUpdateAdminProfileMutation,
} from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function AdminDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const pushToast = useAppStore((s) => s.pushToast);

  const detailQuery = useAdminDetailQuery(id);
  const updateProfileMutation = useUpdateAdminProfileMutation(id);
  const suspendMutation = useSuspendAdminMutation(id);
  const activateMutation = useActivateAdminMutation(id);
  const resetPwMutation = useResetAdminPasswordMutation(id);
  const revokeSessionsMutation = useRevokeAdminSessionsMutation(id);

  const [editOpen, setEditOpen] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [activateConfirmOpen, setActivateConfirmOpen] = useState(false);
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [resetPwOpen, setResetPwOpen] = useState(false);
  const [generatedPwOnce, setGeneratedPwOnce] = useState<string | null>(null);

  const profileForm = useForm<UpdateAdminProfileInput>({
    resolver: zodResolver(updateAdminProfileSchema),
  });

  const suspendForm = useForm<SuspendAccountInput>({
    resolver: zodResolver(suspendAccountSchema),
    defaultValues: { reason: '' },
  });

  const resetPwForm = useForm<ResetAdminPasswordInput>({
    resolver: zodResolver(resetAdminPasswordSchema),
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
    return <LoadingState message="Loading Admin account details..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Admin Details Unavailable"
        message={
          detailQuery.error instanceof ApiClientError
            ? detailQuery.error.message
            : 'Unable to load Admin details.'
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const admin = detailQuery.data;

  const handleSaveProfile = async (values: UpdateAdminProfileInput) => {
    await updateProfileMutation.mutateAsync(values);
    pushToast({ title: 'Admin profile updated', variant: 'success' });
    setEditOpen(false);
  };

  const handleSuspend = async (values: SuspendAccountInput) => {
    await suspendMutation.mutateAsync(values.reason);
    pushToast({
      title: 'Admin suspended',
      description: 'Active sessions revoked and assigned Players restricted.',
      variant: 'warning',
    });
    suspendForm.reset();
    setSuspendOpen(false);
  };

  const handleActivate = async () => {
    await activateMutation.mutateAsync();
    pushToast({ title: 'Admin reactivated', variant: 'success' });
  };

  const handleRevokeSessions = async () => {
    const res = await revokeSessionsMutation.mutateAsync();
    pushToast({
      title: 'Sessions revoked',
      description: `${res.revokedCount} active session(s) invalidated.`,
      variant: 'success',
    });
  };

  const handleResetPassword = async (values: ResetAdminPasswordInput) => {
    const res = await resetPwMutation.mutateAsync(values);
    pushToast({
      title: 'Temporary password reset',
      description: `${res.revokedSessionsCount} active session(s) revoked.`,
      variant: 'success',
    });
    if (res.generatedTemporaryPassword) {
      setGeneratedPwOnce(res.generatedTemporaryPassword);
    } else {
      setResetPwOpen(false);
      resetPwForm.reset();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button asChild size="sm" variant="ghost" className="-ml-2">
            <Link to="/super-admin/admins">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Admins
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold">{admin.displayName}</h1>
            <AccountStatusBadge status={admin.status} />
          </div>
          <p className="font-mono text-xs text-[var(--text-muted)]">
            @{admin.username} • ID {admin.id}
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
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRevokeConfirmOpen(true)}
          >
            Revoke Sessions ({admin.activeSessionsCount})
          </Button>
          {admin.status === 'ACTIVE' ? (
            <Button size="sm" variant="danger" onClick={() => setSuspendOpen(true)}>
              <ShieldOff className="h-3.5 w-3.5" />
              Suspend Admin
            </Button>
          ) : (
            <Button
              size="sm"
              variant="primary"
              onClick={() => setActivateConfirmOpen(true)}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Activate Admin
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Email</p>
              <p>{admin.email ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Mobile Number</p>
              <p>{admin.mobileNumber ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Assigned Players</p>
              <p className="font-mono">{admin.playerCount}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Last Login</p>
              <p>
                {admin.lastLoginAt
                  ? new Date(admin.lastLoginAt).toLocaleString()
                  : 'Never'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Password Change Required</p>
              <p>{admin.mustChangePassword ? 'Yes (temporary)' : 'No'}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Created</p>
              <p>{new Date(admin.createdAt).toLocaleString()}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-[var(--text-muted)]">Administrative Notes</p>
              <p className="whitespace-pre-wrap text-[var(--text-secondary)]">
                {admin.adminNotes ?? 'No notes recorded.'}
              </p>
            </div>
            {admin.suspendedReason && (
              <div className="rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] p-3 sm:col-span-2">
                <p className="text-xs font-semibold text-[var(--status-danger)]">
                  Suspension Reason
                </p>
                <p className="mt-1 text-xs">{admin.suspendedReason}</p>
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
            <CardDescription>Double-entry ledger &amp; return monitoring</CardDescription>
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

      {/* Assigned Players */}
      <Card>
        <CardHeader>
          <CardTitle>Assigned Players ({admin.playerCount})</CardTitle>
          <CardDescription>
            Suspending an Admin enforces effective hierarchy restriction on their Players
            without permanently overwriting individual Player statuses.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {admin.assignedPlayers.length === 0 ? (
            <EmptyState
              title="No Players assigned to this Admin"
              description="Players created by this Admin will appear here."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Username</TableHead>
                  <TableHead>Display Name</TableHead>
                  <TableHead>Individual Status</TableHead>
                  <TableHead>Effective Status</TableHead>
                  <TableHead>Last Login</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {admin.assignedPlayers.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link
                        to={`/super-admin/players/${p.id}`}
                        className="font-mono text-xs hover:underline"
                      >
                        @{p.username}
                      </Link>
                    </TableCell>
                    <TableCell>{p.displayName}</TableCell>
                    <TableCell>
                      <AccountStatusBadge status={p.status} />
                    </TableCell>
                    <TableCell>
                      <AccountStatusBadge status={p.effectiveStatus} />
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {p.lastLoginAt
                        ? new Date(p.lastLoginAt).toLocaleString()
                        : 'Never'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Account Audit Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Audit History</CardTitle>
        </CardHeader>
        <CardContent>
          {admin.recentAuditLogs.length === 0 ? (
            <EmptyState title="No audit logs for this Admin" />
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
                {admin.recentAuditLogs.map((log) => (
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
        title="Edit Admin Profile"
        description="Update permitted profile fields only. Role and hierarchy cannot be modified here."
      >
        <form
          onSubmit={profileForm.handleSubmit(handleSaveProfile)}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1">
            <Label htmlFor="edit-display-name">Display Name</Label>
            <Input id="edit-display-name" {...profileForm.register('displayName')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-email">Email</Label>
            <Input id="edit-email" type="email" {...profileForm.register('email')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-mobile">Mobile Number</Label>
            <Input id="edit-mobile" {...profileForm.register('mobileNumber')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-notes">Administrative Notes</Label>
            <Textarea id="edit-notes" {...profileForm.register('adminNotes')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateProfileMutation.isPending}>
              Save Profile
            </Button>
          </div>
        </form>
      </Modal>

      {/* Suspend Admin Modal */}
      <Modal
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title="Suspend Admin Account"
        description="Suspending this Admin immediately revokes active sessions and restricts their assigned Players from protected access."
      >
        <form
          onSubmit={suspendForm.handleSubmit(handleSuspend)}
          className="space-y-3.5"
          noValidate
        >
          <div className="space-y-1">
            <Label htmlFor="suspend-reason">Suspension Reason</Label>
            <Textarea
              id="suspend-reason"
              placeholder="Document the administrative reason..."
              {...suspendForm.register('reason')}
            />
            {suspendForm.formState.errors.reason && (
              <p className="text-xs text-[var(--status-danger)]">
                {suspendForm.formState.errors.reason.message}
              </p>
            )}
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
        title="Reset Admin Temporary Password"
        description="All active sessions for this Admin will be revoked immediately."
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
            onSubmit={resetPwForm.handleSubmit(handleResetPassword)}
            className="space-y-3.5"
            noValidate
          >
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs">
              <input
                id="reset-gen-pw"
                type="checkbox"
                {...resetPwForm.register('generateTemporaryPassword')}
              />
              <Label htmlFor="reset-gen-pw" className="cursor-pointer text-xs">
                Generate random temporary password (displayed once)
              </Label>
            </div>

            {!generateResetPw && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="reset-pw">New Temporary Password</Label>
                  <PasswordInput
                    id="reset-pw"
                    {...resetPwForm.register('temporaryPassword')}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="reset-confirm-pw">Confirm Password</Label>
                  <PasswordInput
                    id="reset-confirm-pw"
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
        open={activateConfirmOpen}
        onOpenChange={setActivateConfirmOpen}
        title="Reactivate Admin Account"
        description="Reactivating this Admin restores their login access. Individually suspended Players remain suspended."
        confirmLabel="Activate Admin"
        onConfirm={() => void handleActivate()}
      />

      <ConfirmDialog
        open={revokeConfirmOpen}
        onOpenChange={setRevokeConfirmOpen}
        title="Revoke All Admin Sessions"
        description="This signs the Admin out across all browsers immediately."
        confirmLabel="Revoke All Sessions"
        variant="danger"
        onConfirm={() => void handleRevokeSessions()}
      />
    </div>
  );
}
