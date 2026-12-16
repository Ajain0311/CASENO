import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';
import { mfaVerifySchema, type MfaVerifyInput } from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/states';
import {
  getRoleHomePath,
  useCurrentUser,
  useLogoutMutation,
  useVerifyMfaMutation,
} from '@/hooks/useAuth';
import { AuthShell } from '@/components/auth/AuthShell';
import { ApiClientError } from '@/services/api-client';

export function MfaVerifyPage() {
  const navigate = useNavigate();
  const currentUserQuery = useCurrentUser();
  const verifyMfa = useVerifyMfaMutation();
  const logoutMutation = useLogoutMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MfaVerifyInput>({
    resolver: zodResolver(mfaVerifySchema),
    defaultValues: { code: '' },
  });

  if (currentUserQuery.isLoading) {
    return (
      <AuthShell title="Two-Factor Verification" subtitle="Enter your authenticator code to continue.">
        <div className="mx-auto max-w-md py-12">
          <LoadingState message="Checking MFA session status..." />
        </div>
      </AuthShell>
    );
  }

  if (currentUserQuery.isError || !currentUserQuery.data) {
    return <Navigate to="/login" replace />;
  }

  const { user, session } = currentUserQuery.data;
  if (!session.mfaRequired) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const onSubmit = async (values: MfaVerifyInput) => {
    try {
      const result = await verifyMfa.mutateAsync(values.code);
      if (result.user.mustChangePassword) {
        navigate('/change-password', { replace: true });
        return;
      }
      navigate(getRoleHomePath(result.user.role), { replace: true });
    } catch {
      // Handled in UI
    }
  };

  const errorMessage =
    verifyMfa.error instanceof ApiClientError
      ? verifyMfa.error.message
      : verifyMfa.error
        ? 'Verification failed.'
        : null;

  return (
    <AuthShell title="Two-Factor Verification" subtitle="Enter your authenticator code to continue.">
      <div className="mx-auto max-w-md py-8">
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] text-[var(--accent-primary)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <CardTitle as="h1" className="text-lg">
              Multi-Factor Verification
            </CardTitle>
            <CardDescription>
              Enter the 6-digit code from your authenticator app or a one-time recovery
              code to unlock your session.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <ErrorState title="Verification Error" message={errorMessage} />
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="mfa-code">Authenticator or Recovery Code</Label>
                <Input
                  id="mfa-code"
                  autoFocus
                  autoComplete="one-time-code"
                  placeholder="123456 or XXXX-XXXX-XXXX"
                  className="font-mono"
                  {...register('code')}
                />
                {errors.code && (
                  <p className="text-xs text-[var(--status-danger)]">{errors.code.message}</p>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={verifyMfa.isPending}
                >
                  {verifyMfa.isPending ? 'Verifying...' : 'Verify Session'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    await logoutMutation.mutateAsync();
                    navigate('/login', { replace: true });
                  }}
                >
                  Sign Out
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AuthShell>
  );
}
