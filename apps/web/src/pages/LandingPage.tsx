import { CheckCircle2, Coins, Gamepad2, Lock, Server, ShieldCheck } from 'lucide-react';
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
import { webConfig } from '@/config/env';
import { getRoleHomePath, useCurrentUser } from '@/hooks/useAuth';
import { usePublicPlatformOverviewQuery } from '@/hooks/usePlayer';
import { useApiHealth } from '@/hooks/useSystemStatus';
import { AppShell } from '@/layouts/AppShell';

export function LandingPage() {
  const healthQuery = useApiHealth();
  const publicQuery = usePublicPlatformOverviewQuery();
  const currentUserQuery = useCurrentUser();
  const authenticatedUser = currentUserQuery.data?.user;

  const platformName = publicQuery.data?.platformName ?? webConfig.appName;
  const platformDescription =
    publicQuery.data?.platformDescription ??
    'Multi-tier non-monetary virtual-coin free-play gaming platform.';
  const brandingNotice =
    publicQuery.data?.brandingNotice ??
    'Virtual coins are non-purchasable and non-redeemable.';
  const categories = publicQuery.data?.categories ?? [];

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Hero */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-hero)] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">Free-Play Gaming Platform</Badge>
                <Badge variant="neutral">{brandingNotice}</Badge>
                {publicQuery.data?.maintenanceMode && (
                  <Badge variant="warning">Scheduled Maintenance</Badge>
                )}
              </div>
              <div className="flex items-center gap-3">
                {publicQuery.data?.platformLogoRef ? (
                  <img
                    src={publicQuery.data.platformLogoRef}
                    alt={platformName}
                    className="h-10 w-10 rounded-[var(--radius-md)] object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--player-accent-electric)] text-[var(--player-accent-electric-foreground)]">
                    <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                )}
                <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  {platformName}
                </h1>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
                {platformDescription} Accounts are provisioned exclusively by assigned
                administrators with server-authoritative virtual coin accounting and MFA
                protection.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                    Sign In to Your Account
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Free-Play Game Categories Overview */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Free-Play Game Categories
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Sign in with your administrator-issued credentials to browse enabled titles and manage your virtual coins.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Card key={cat.slug}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Gamepad2 className="h-4 w-4 text-[var(--player-accent-electric)]" />
                    {cat.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-[var(--text-secondary)]">
                  {cat.description ?? 'Configured free-play virtual category.'}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Security & Live Health */}
        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-[var(--status-success)]" />
                Zero-Monetary & Security Architecture
              </CardTitle>
              <CardDescription>
                Enforced at API middleware, application, and PostgreSQL layers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p className="flex items-start gap-2">
                <Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-player)]" />
                Double-entry integer accounting with zero deposits, withdrawals, or real-money value.
              </p>
              <p>
                • Admin-issued onboarding only (<code className="text-xs">SUPER_ADMIN → ADMIN → PLAYER</code>); no public self-registration.
              </p>
              <p>
                • Database-backed HTTP-only sessions, CSRF protection, Argon2id hashing, and Super Admin TOTP MFA.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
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
                <div className="space-y-3 text-xs text-[var(--text-secondary)]">
                  <p>
                    API server unreachable locally. Start with{' '}
                    <code className="text-xs">pnpm dev:api</code>.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void healthQuery.refetch()}
                  >
                    Retry Health Check
                  </Button>
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[var(--text-muted)]">Service</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {healthQuery.data?.service}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Environment</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {healthQuery.data?.environment}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Uptime</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {healthQuery.data?.uptimeSeconds}s
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Status</dt>
                    <dd className="font-mono text-[var(--status-success)]">
                      {healthQuery.data?.status}
                    </dd>
                  </div>
                </dl>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
