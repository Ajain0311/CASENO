import { CheckCircle2, Lock, Server, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/primitives';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { webConfig } from '@/config/env';
import { getRoleHomePath, useCurrentUser } from '@/hooks/useAuth';
import { useApiHealth } from '@/hooks/useSystemStatus';
import { AppShell } from '@/layouts/AppShell';

const FOUNDATION_MODULES = [
  {
    module: 'Backend API & Security Pipeline',
    status: 'Implemented (Phase 1)',
    scope: 'Express 5, Zod validation, correlation IDs, Pino redacting logs, CORS, Helmet',
  },
  {
    module: 'Authentication, Sessions & MFA',
    status: 'Implemented (Phase 2)',
    scope: 'Argon2id, HTTP-only DB sessions, CSRF, RBAC, hierarchy isolation, Super Admin TOTP MFA',
  },
  {
    module: 'Super Admin & Admin Panels',
    status: 'Scheduled (Phase 3–4)',
    scope: 'Admin provisioning, Player onboarding, SystemSettings UI, audit viewer',
  },
  {
    module: 'Virtual Coin Ledger & Games',
    status: 'Scheduled (Phase 5–8)',
    scope: 'Immutable integer ledger, return workflows, Player lobby, free-play games',
  },
] as const;

export function LandingPage() {
  const healthQuery = useApiHealth();
  const currentUserQuery = useCurrentUser();
  const authenticatedUser = currentUserQuery.data?.user;

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Badge variant="neutral">Phase 2 Authentication Active</Badge>
              <Badge variant="neutral">Non-Monetary Virtual Coins Only</Badge>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {webConfig.appName} Platform
            </h1>
            <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
              Multi-tier hierarchical virtual-coin gaming management platform with
              database-backed authentication, strict role hierarchy, and Super Admin TOTP MFA.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {authenticatedUser ? (
              <Button asChild size="sm">
                <Link to={getRoleHomePath(authenticatedUser.role)}>
                  Open {authenticatedUser.role.replace('_', ' ')} Workspace
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link to="/login">
                  <Lock className="h-3.5 w-3.5" />
                  Sign In
                </Link>
              </Button>
            )}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-[var(--accent-primary)]" />
                  API Health Status
                </CardTitle>
                {healthQuery.isLoading ? (
                  <Badge variant="neutral">Checking</Badge>
                ) : healthQuery.isError ? (
                  <Badge variant="danger">Unreachable</Badge>
                ) : (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Healthy
                  </Badge>
                )}
              </div>
              <CardDescription>
                Live response from <code className="text-xs">GET /api/health</code>
              </CardDescription>
            </CardHeader>
            <CardContent>
              {healthQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : healthQuery.isError ? (
                <div className="space-y-3 text-sm text-[var(--text-secondary)]">
                  <p>
                    The API server is not reachable right now. Start the backend locally with{' '}
                    <code className="text-xs">pnpm dev:api</code>.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => void healthQuery.refetch()}>
                    Retry Health Check
                  </Button>
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Service</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {healthQuery.data?.service}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Environment</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {healthQuery.data?.environment}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Uptime</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {healthQuery.data?.uptimeSeconds}s
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Status</dt>
                    <dd className="font-mono text-[var(--status-success)]">
                      {healthQuery.data?.status}
                    </dd>
                  </div>
                </dl>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)]" />
                Security & Hierarchy Posture
              </CardTitle>
              <CardDescription>
                Active protections enforced by backend middleware and PostgreSQL
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-[var(--text-secondary)]">
              <p>
                • Exclusive non-purchasable, non-redeemable virtual coins; zero real-money
                wagering or settlement.
              </p>
              <p>
                • Strict 3-tier hierarchy (<code className="text-xs">SUPER_ADMIN → ADMIN → PLAYER</code>)
                with no public self-registration.
              </p>
              <p>
                • HTTP-only database-backed sessions, CSRF validation, Argon2id hashing, and
                Super Admin TOTP MFA.
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Platform Phase Progress
          </h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Layer</TableHead>
                <TableHead>Phase Status</TableHead>
                <TableHead>Scope</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {FOUNDATION_MODULES.map((row) => (
                <TableRow key={row.module}>
                  <TableCell className="font-medium">{row.module}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status.startsWith('Implemented') ? 'success' : 'neutral'
                      }
                    >
                      {row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-[var(--text-secondary)]">{row.scope}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </AppShell>
  );
}
