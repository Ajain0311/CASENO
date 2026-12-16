import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Gamepad2, KeyRound, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loginSchema, type LoginInput } from '@caseno/validation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PasswordInput } from '@/components/ui/password-input';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/states';
import { AuthShell } from '@/components/auth/AuthShell';
import { getRoleHomePath, useCurrentUser, useLoginMutation } from '@/hooks/useAuth';
import { ApiClientError } from '@/services/api-client';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason');
  const currentUserQuery = useCurrentUser();
  const loginMutation = useLoginMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  useEffect(() => {
    const authData = currentUserQuery.data;
    if (!authData) {
      return;
    }

    if (authData.session.mfaRequired) {
      navigate('/mfa-verify', { replace: true });
      return;
    }
    if (authData.session.mfaEnrollmentRequired) {
      navigate('/mfa-enroll', { replace: true });
      return;
    }
    if (authData.user.mustChangePassword) {
      navigate('/change-password', { replace: true });
      return;
    }

    navigate(getRoleHomePath(authData.user.role), { replace: true });
  }, [currentUserQuery.data, navigate]);

  const onSubmit = async (values: LoginInput) => {
    try {
      const result = await loginMutation.mutateAsync(values);
      if (result.session.mfaRequired) {
        navigate('/mfa-verify', { replace: true });
        return;
      }
      if (result.session.mfaEnrollmentRequired) {
        navigate('/mfa-enroll', { replace: true });
        return;
      }
      if (result.user.mustChangePassword) {
        navigate('/change-password', { replace: true });
        return;
      }
      navigate(getRoleHomePath(result.user.role), { replace: true });
    } catch {
      // Handled by loginMutation.error UI
    }
  };

  const apiErrorMessage =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.error
        ? 'Unable to sign in right now. Please try again.'
        : null;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Enter your administrator-issued username and password to continue."
    >
      <div className="flex flex-col gap-4">
        {reason === 'session_expired' && (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] px-4 py-3 text-sm text-[var(--text-primary)]"
          >
            Your session expired or was revoked. Please sign in again.
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--player-surface-interactive)] text-[var(--player-accent-electric)]">
                <KeyRound className="h-5 w-5" />
              </div>
              <Badge variant="neutral" className="gap-1">
                <Gamepad2 className="h-3 w-3" />
                Free-Play Access
              </Badge>
            </div>
            <CardTitle as="h1" className="text-lg">
              Sign in to CASENO
            </CardTitle>
            <CardDescription>
              Enter your administrator-issued username and password. Public registration is disabled.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {apiErrorMessage && (
              <ErrorState title="Sign-in Failed" message={apiErrorMessage} />
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  autoComplete="username"
                  autoFocus
                  placeholder="Enter username"
                  {...register('username')}
                />
                {errors.username && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.username.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  placeholder="Enter password"
                  {...register('password')}
                />
                {errors.password && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              <span>
                Accounts are provisioned through the platform hierarchy. Public
                self-registration is disabled.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </AuthShell>
  );
}
