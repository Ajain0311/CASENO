import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { SECURITY_POLICY } from '@caseno/config';
import { changePasswordSchema, type ChangePasswordInput } from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/states';
import {
  getRoleHomePath,
  useChangePasswordMutation,
  useCurrentUser,
} from '@/hooks/useAuth';
import { AuthShell } from '@/components/auth/AuthShell';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const { data: authData } = useCurrentUser();
  const mutation = useChangePasswordMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordInput) => {
    try {
      await mutation.mutateAsync(values);
      pushToast({
        title: 'Password Updated',
        description: 'Other active sessions have been revoked.',
        variant: 'success',
      });
      if (authData) {
        navigate(getRoleHomePath(authData.user.role), { replace: true });
      }
    } catch {
      // Handled in UI
    }
  };

  const errorMessage =
    mutation.error instanceof ApiClientError
      ? mutation.error.message
      : mutation.error
        ? 'Unable to update password.'
        : null;

  return (
    <AuthShell title="Change Password" subtitle="Update your password before accessing your account.">
      <div className="mx-auto max-w-md py-8">
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] text-[var(--accent-primary)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <CardTitle as="h1" className="text-lg">
              {authData?.user.mustChangePassword
                ? 'Mandatory Password Change'
                : 'Change Password'}
            </CardTitle>
            <CardDescription>
              {authData?.user.mustChangePassword
                ? 'You must replace your temporary credentials before continuing.'
                : `Passwords must be at least ${SECURITY_POLICY.password.minLength} characters with uppercase, lowercase, digit, and special character.`}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <ErrorState title="Password Update Failed" message={errorMessage} />
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="current-password">Current Password</Label>
                <PasswordInput
                  id="current-password"
                  autoComplete="current-password"
                  {...register('currentPassword')}
                />
                {errors.currentPassword && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">New Password</Label>
                <PasswordInput
                  id="new-password"
                  autoComplete="new-password"
                  {...register('newPassword')}
                />
                {errors.newPassword && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={mutation.isPending}>
                  {mutation.isPending ? 'Updating...' : 'Update Password'}
                </Button>
                {!authData?.user.mustChangePassword && authData && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(getRoleHomePath(authData.user.role))}
                  >
                    Back
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AuthShell>
  );
}
