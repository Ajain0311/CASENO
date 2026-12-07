import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Copy, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { createPlayerSchema, type CreatePlayerInput } from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/form-controls';
import { PasswordInput } from '@/components/ui/password-input';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/states';
import {
  useAdminDashboardQuery,
  useAdminEffectiveSettingsQuery,
  useCreateAdminPlayerMutation,
} from '@/hooks/useAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function AdminCreatePlayerPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const dashboardQuery = useAdminDashboardQuery();
  const settingsQuery = useAdminEffectiveSettingsQuery();
  const createMutation = useCreateAdminPlayerMutation();
  const [generatedPasswordOnce, setGeneratedPasswordOnce] = useState<string | null>(null);
  const [createdPlayerId, setCreatedPlayerId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CreatePlayerInput>({
    resolver: zodResolver(createPlayerSchema),
    defaultValues: {
      username: '',
      displayName: '',
      generateTemporaryPassword: true,
      temporaryPassword: '',
      confirmPassword: '',
      email: '',
      mobileNumber: '',
      status: 'ACTIVE',
      adminNotes: '',
    },
  });

  const generateTemp = watch('generateTemporaryPassword');
  const counts = dashboardQuery.data?.counts;
  const settings = settingsQuery.data;

  const limitReached =
    counts !== undefined && counts.remainingCapacity <= 0;
  const creationDisabled =
    settings !== undefined && (!settings.creationEnabled || settings.maintenanceMode);

  const onSubmit = async (values: CreatePlayerInput) => {
    try {
      const result = await createMutation.mutateAsync(values);
      pushToast({
        title: 'Player Created',
        description: `Player "@${result.player.username}" created under your account.`,
        variant: 'success',
      });
      if (result.generatedTemporaryPassword) {
        setGeneratedPasswordOnce(result.generatedTemporaryPassword);
        setCreatedPlayerId(result.player.id);
      } else {
        navigate(`/admin/players/${result.player.id}`, { replace: true });
      }
    } catch {
      // Handled in UI
    }
  };

  const apiError =
    createMutation.error instanceof ApiClientError
      ? createMutation.error.message
      : createMutation.error
        ? 'Failed to create Player account.'
        : null;

  return (
    <div className="max-w-2xl space-y-4">
      <Button asChild size="sm" variant="ghost" className="-ml-2">
        <Link to="/admin/players">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Players
        </Link>
      </Button>

      <div>
        <h1 className="text-xl font-semibold tracking-tight">Create Player Account</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          New Players are automatically linked to your Admin hierarchy and must replace
          their temporary password on first sign-in.
        </p>
      </div>

      {counts && (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          Capacity: <strong className="text-[var(--text-primary)]">{counts.playersTotal}</strong>{' '}
          / {counts.maxPlayersPerAdmin} used ({counts.remainingCapacity} remaining).
          {settings && (
            <span className="ml-2">
              Username length: {settings.minUsernameLength}–{settings.maxUsernameLength} chars.
            </span>
          )}
        </div>
      )}

      {(limitReached || creationDisabled) && (
        <ErrorState
          title="Player Creation Unavailable"
          message={
            creationDisabled
              ? 'Player creation is disabled by platform settings or maintenance mode.'
              : 'You have reached your maximum Player capacity limit.'
          }
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[var(--accent-primary)]" />
            Player Onboarding Form
          </CardTitle>
          <CardDescription>
            Username is sufficient for Player sign-in; email and mobile are optional.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {generatedPasswordOnce ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Copy this generated temporary password now and share it securely with the
                Player. It will never be displayed again:
              </p>
              <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 font-mono text-sm">
                <span className="break-all">{generatedPasswordOnce}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(generatedPasswordOnce);
                    pushToast({ title: 'Temporary password copied', variant: 'success' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </Button>
              </div>
              <Button
                className="w-full"
                onClick={() =>
                  navigate(
                    createdPlayerId ? `/admin/players/${createdPlayerId}` : '/admin/players',
                    { replace: true },
                  )
                }
              >
                View Created Player
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {apiError && <ErrorState title="Creation Failed" message={apiError} />}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="player-username">Username</Label>
                  <Input id="player-username" {...register('username')} />
                  {errors.username && (
                    <p className="text-xs text-[var(--status-danger)]">
                      {errors.username.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="player-display-name">Display Name</Label>
                  <Input id="player-display-name" {...register('displayName')} />
                  {errors.displayName && (
                    <p className="text-xs text-[var(--status-danger)]">
                      {errors.displayName.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="player-email">Email (Optional)</Label>
                  <Input id="player-email" type="email" {...register('email')} />
                  {errors.email && (
                    <p className="text-xs text-[var(--status-danger)]">
                      {errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="player-mobile">Mobile Number (Optional)</Label>
                  <Input id="player-mobile" {...register('mobileNumber')} />
                  {errors.mobileNumber && (
                    <p className="text-xs text-[var(--status-danger)]">
                      {errors.mobileNumber.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="player-status">Account Status</Label>
                <Select id="player-status" {...register('status')}>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="PENDING">Pending</option>
                </Select>
              </div>

              <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs">
                <input
                  id="player-gen-pw"
                  type="checkbox"
                  {...register('generateTemporaryPassword')}
                />
                <Label htmlFor="player-gen-pw" className="cursor-pointer text-xs">
                  Generate cryptographically secure temporary password (shown once)
                </Label>
              </div>

              {!generateTemp && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="player-temp-pw">Temporary Password</Label>
                    <PasswordInput id="player-temp-pw" {...register('temporaryPassword')} />
                    {errors.temporaryPassword && (
                      <p className="text-xs text-[var(--status-danger)]">
                        {errors.temporaryPassword.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="player-confirm-pw">Confirm Password</Label>
                    <PasswordInput id="player-confirm-pw" {...register('confirmPassword')} />
                    {errors.confirmPassword && (
                      <p className="text-xs text-[var(--status-danger)]">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="player-notes">Administrative Notes (Optional)</Label>
                <Textarea id="player-notes" {...register('adminNotes')} />
              </div>

              <Button
                type="submit"
                disabled={createMutation.isPending || limitReached || creationDisabled}
              >
                {createMutation.isPending ? 'Creating Player...' : 'Create Player'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
