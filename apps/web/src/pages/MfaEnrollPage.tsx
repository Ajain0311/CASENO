import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Copy, Download, Shield } from 'lucide-react';
import QRCode from 'qrcode';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import type { MfaEnrollSetupDto } from '@caseno/shared';
import {
  mfaEnrollConfirmSchema,
  type MfaEnrollConfirmInput,
} from '@caseno/validation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/states';
import {
  getRoleHomePath,
  useConfirmMfaEnrollmentMutation,
  useCurrentUser,
  useStartMfaEnrollmentMutation,
} from '@/hooks/useAuth';
import { AuthShell } from '@/components/auth/AuthShell';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function MfaEnrollPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const { data: authData } = useCurrentUser();
  const startMutation = useStartMfaEnrollmentMutation();
  const confirmMutation = useConfirmMfaEnrollmentMutation();

  const [setup, setSetup] = useState<MfaEnrollSetupDto | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!setup?.otpauthUri) {
      setQrDataUrl(null);
      return;
    }
    void QRCode.toDataURL(setup.otpauthUri, {
      width: 192,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [setup?.otpauthUri]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MfaEnrollConfirmInput>({
    resolver: zodResolver(mfaEnrollConfirmSchema),
    defaultValues: { code: '' },
  });

  const handleStart = async () => {
    try {
      const result = await startMutation.mutateAsync();
      setSetup(result);
    } catch {
      // Handled via error UI
    }
  };

  const handleConfirm = async (values: MfaEnrollConfirmInput) => {
    try {
      const result = await confirmMutation.mutateAsync(values.code);
      setRecoveryCodes(result.recoveryCodes);
      pushToast({
        title: 'MFA Enabled',
        description: 'Save your one-time recovery codes in a secure location.',
        variant: 'success',
      });
    } catch {
      // Handled via error UI
    }
  };

  const copyText = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    pushToast({ title: `${label} copied`, variant: 'default' });
  };

  const activeError = startMutation.error ?? confirmMutation.error;
  const errorMessage =
    activeError instanceof ApiClientError
      ? activeError.message
      : activeError
        ? 'MFA enrollment failed.'
        : null;

  return (
    <AuthShell title="Set Up Two-Factor Auth" subtitle="Protect your account with an authenticator app.">
      <div className="mx-auto max-w-lg py-8">
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] text-[var(--accent-primary)]">
              <Shield className="h-5 w-5" />
            </div>
            <CardTitle as="h1" className="text-lg">
              Super Admin TOTP MFA Enrollment
            </CardTitle>
            <CardDescription>
              Configure an authenticator app (Google Authenticator, 1Password, Authy, or
              Bitwarden) to protect your Super Admin account.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <ErrorState title="MFA Setup Error" message={errorMessage} />
            )}

            {recoveryCodes ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--status-success)]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>MFA has been enabled and verified.</span>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">
                  Store these one-time recovery codes offline. They will not be shown again:
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 font-mono text-xs">
                  {recoveryCodes.map((code) => (
                    <div key={code}>{code}</div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void copyText('Recovery codes', recoveryCodes.join('\n'))}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Codes
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const blob = new Blob([`${recoveryCodes.join('\n')}\n`], {
                        type: 'text/plain;charset=utf-8',
                      });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = 'caseno-mfa-recovery-codes.txt';
                      link.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    onClick={() =>
                      navigate(
                        authData ? getRoleHomePath(authData.user.role) : '/super-admin',
                        { replace: true },
                      )
                    }
                  >
                    Continue to Console
                  </Button>
                </div>
              </div>
            ) : !setup ? (
              <div className="space-y-4">
                {authData?.user.mfaEnabled ? (
                  <p className="text-sm text-[var(--text-secondary)]">
                    MFA is already active on this account.
                  </p>
                ) : (
                  <Button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={startMutation.isPending}
                    className="w-full"
                  >
                    {startMutation.isPending ? 'Generating Secret...' : 'Generate MFA Secret'}
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {qrDataUrl && (
                  <div className="flex flex-col items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 text-center">
                    <div className="rounded-[var(--radius-md)] bg-white p-2 shadow-sm">
                      <img
                        src={qrDataUrl}
                        alt="TOTP Authenticator Setup QR Code"
                        width={176}
                        height={176}
                        className="h-44 w-44"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Scan with your authenticator app. Generated locally in your browser — MFA secrets never leave this session.
                    </p>
                  </div>
                )}
                <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--text-secondary)]">
                      Manual Setup Key (Base32)
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void copyText('Secret key', setup.secretBase32)}
                    >
                      <Copy className="h-3 w-3" />
                      Copy
                    </Button>
                  </div>
                  <p className="break-all font-mono text-[var(--text-primary)]">
                    {setup.secretBase32}
                  </p>
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void copyText('otpauth URI', setup.otpauthUri)}
                    >
                      <Copy className="h-3 w-3" />
                      Copy otpauth:// URI
                    </Button>
                  </div>
                </div>

                <form onSubmit={handleSubmit(handleConfirm)} className="space-y-3" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-code">Verify 6-Digit Code</Label>
                    <Input
                      id="enroll-code"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      className="font-mono"
                      {...register('code')}
                    />
                    {errors.code && (
                      <p className="text-xs text-[var(--status-danger)]">
                        {errors.code.message}
                      </p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={confirmMutation.isPending}
                  >
                    {confirmMutation.isPending ? 'Finalizing...' : 'Verify & Activate MFA'}
                  </Button>
                </form>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AuthShell>
  );
}
