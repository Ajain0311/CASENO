import { useState } from 'react';
import { KeyRound, Lock, Shield, Trash2 } from 'lucide-react';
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
import { useRevokeSessionMutation } from '@/hooks/useAuth';
import { useSuperAdminSecurityQuery } from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function SecurityOverviewPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const securityQuery = useSuperAdminSecurityQuery();
  const revokeMutation = useRevokeSessionMutation();
  const [confirmSessionId, setConfirmSessionId] = useState<string | null>(null);

  if (securityQuery.isLoading) {
    return <LoadingState message="Loading Super Admin security posture..." />;
  }

  if (securityQuery.isError || !securityQuery.data) {
    return (
      <ErrorState
        title="Security Overview Unavailable"
        message={
          securityQuery.error instanceof ApiClientError
            ? securityQuery.error.message
            : 'Database or API unavailable.'
        }
        onRetry={() => void securityQuery.refetch()}
      />
    );
  }

  const data = securityQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Security Overview</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage your MFA status, active sessions, password security, and review enforced
            platform security policies.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/change-password">
              <KeyRound className="h-3.5 w-3.5" />
              Change Password
            </Link>
          </Button>
          {!data.account.mfaEnabled && (
            <Button asChild size="sm">
              <Link to="/mfa-enroll">
                <Shield className="h-3.5 w-3.5" />
                Enroll TOTP MFA
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account & MFA Posture</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Username</p>
              <p className="font-mono">@{data.account.username}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">MFA Status</p>
              <div className="mt-1">
                <Badge variant={data.account.mfaEnabled ? 'success' : 'warning'}>
                  {data.account.mfaEnabled ? 'TOTP Enabled' : 'Not Enrolled'}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Last Login</p>
              <p>
                {data.account.lastLoginAt
                  ? new Date(data.account.lastLoginAt).toLocaleString()
                  : 'First session'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Lockout Threshold</p>
              <p>
                {data.lockoutPolicy.maxFailedAttempts} attempts /{' '}
                {data.lockoutPolicy.lockoutDurationMinutes}m
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[var(--accent-primary)]" />
              Platform Security Policy (Read-Only)
            </CardTitle>
            <CardDescription>{data.securityPolicySummary.note}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Minimum Password Length</p>
              <p className="font-mono">{data.securityPolicySummary.passwordMinLength} chars</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Session Lifetime</p>
              <p className="font-mono">
                {Math.round(data.securityPolicySummary.sessionExpirationSeconds / 3600)}h
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Idle Timeout</p>
              <p className="font-mono">
                {Math.round(data.securityPolicySummary.sessionIdleTimeoutSeconds / 60)}m
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Production MFA Mandate</p>
              <p>
                {data.securityPolicySummary.mfaMandatoryInProduction
                  ? 'Mandatory'
                  : 'Optional'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Sessions */}
      <Card>
        <CardHeader>
          <CardTitle>Active Super Admin Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {data.activeSessions.length === 0 ? (
            <EmptyState title="No active sessions" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Last Activity</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.activeSessions.map((session) => (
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

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Login Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentLogins.length === 0 ? (
              <EmptyState title="No recent logins" />
            ) : (
              <div className="space-y-2 text-xs">
                {data.recentLogins.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <span className="font-mono">{item.action}</span>
                    <span className="text-[var(--text-secondary)]">
                      {item.ipAddress ?? '—'} •{' '}
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Failed Login & Lockout Events</CardTitle>
          </CardHeader>
          <CardContent>
            {data.failedLogins.length === 0 ? (
              <EmptyState title="No failed login events recorded" />
            ) : (
              <div className="space-y-2 text-xs">
                {data.failedLogins.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <span className="font-mono text-[var(--status-danger)]">
                      {item.action}
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      {item.ipAddress ?? '—'} •{' '}
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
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
        description="Revoking this session will immediately invalidate its authentication cookie."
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
          void securityQuery.refetch();
        }}
      />
    </div>
  );
}
