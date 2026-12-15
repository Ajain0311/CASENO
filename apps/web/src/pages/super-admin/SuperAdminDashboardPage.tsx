import { Coins, ShieldAlert, UserCheck, Users, Wrench } from 'lucide-react';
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
import { EmptyState, ErrorState } from '@/components/ui/states';
import { AccountStatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSuperAdminCoinOverviewQuery } from '@/hooks/useCoins';
import { useSuperAdminCoinReturnOverviewQuery } from '@/hooks/useCoinReturns';
import { useSuperAdminDashboardQuery } from '@/hooks/useSuperAdmin';
import { formatCoinAmount } from '@/services/coins.service';
import { ApiClientError } from '@/services/api-client';

export function SuperAdminDashboardPage() {
  const query = useSuperAdminDashboardQuery();
  const coinOverview = useSuperAdminCoinOverviewQuery();
  const returnOverview = useSuperAdminCoinReturnOverviewQuery();

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-7 w-16" />
              </CardHeader>
            </Card>
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    const message =
      query.error instanceof ApiClientError
        ? query.error.message
        : 'Unable to load dashboard metrics. Ensure PostgreSQL is configured and reachable.';
    return (
      <ErrorState
        title="Dashboard Unavailable"
        message={message}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">Platform Overview</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Live backend-derived hierarchy, security, and configuration summary.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={data.platformStatus.maintenanceMode ? 'warning' : 'success'}>
            <Wrench className="h-3 w-3" />
            Maintenance: {data.platformStatus.maintenanceMode ? 'Active' : 'Off'}
          </Badge>
          <Button asChild size="sm" variant="outline">
            <Link to="/super-admin/admins">Manage Admins</Link>
          </Button>
        </div>
      </div>

      {/* KPI Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5" />
              Total Admins
            </CardDescription>
            <CardTitle className="text-2xl">{data.counts.adminsTotal}</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-3 text-xs text-[var(--text-secondary)]">
            <span>Active: {data.counts.adminsActive}</span>
            <span>Suspended: {data.counts.adminsSuspended}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Total Players
            </CardDescription>
            <CardTitle className="text-2xl">{data.counts.playersTotal}</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-3 text-xs text-[var(--text-secondary)]">
            <span>Active: {data.counts.playersActive}</span>
            <span>Suspended: {data.counts.playersSuspended}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Configuration & Catalog</CardDescription>
            <CardTitle className="text-2xl">
              {data.platformStatus.configuredSettingsCount}/
              {data.platformStatus.totalRegisteredSettingsCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex gap-3 text-xs text-[var(--text-secondary)]">
            <span>Games: {data.platformStatus.gamesCount}</span>
            <span>Enabled: {data.platformStatus.enabledGamesCount}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5" />
              Virtual Coin Ledger
            </CardDescription>
            {coinOverview.isLoading ? (
              <Skeleton className="h-6 w-28" />
            ) : coinOverview.isError || !coinOverview.data ? (
              <CardTitle className="text-base text-[var(--status-danger-fg)]">Unavailable</CardTitle>
            ) : (
              <CardTitle className="text-base tabular-nums">
                {formatCoinAmount(coinOverview.data.supply.treasuryBalance)} {coinOverview.data.policy.coinSymbol}
              </CardTitle>
            )}
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
            {coinOverview.isLoading ? (
              <Skeleton className="h-4 w-44" />
            ) : coinOverview.isError || !coinOverview.data ? (
              <div className="flex items-center justify-between gap-2">
                <span>Unable to load coin ledger overview.</span>
                <Button size="sm" variant="outline" onClick={() => void coinOverview.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <p>
                Issued: {formatCoinAmount(coinOverview.data.supply.totalIssuedSupply)}{' '}
                {coinOverview.data.policy.coinSymbol} • Reconciliation:{' '}
                <span className="font-medium text-[var(--text-primary)]">
                  {coinOverview.data.latestReconciliation
                    ? `${coinOverview.data.latestReconciliation.status} (${coinOverview.data.latestReconciliation.issuesFound} issues)`
                    : 'Not run yet'}
                </span>
              </p>
            )}
            {returnOverview.isLoading ? (
              <Skeleton className="h-4 w-36" />
            ) : returnOverview.isError || !returnOverview.data ? (
              <div className="flex items-center justify-between gap-2">
                <span>Return stats unavailable.</span>
                <Button size="sm" variant="outline" onClick={() => void returnOverview.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <p>
                Pending Returns:{' '}
                <span className="font-medium text-[var(--text-primary)]">
                  {returnOverview.data.counts.pending}
                </span>{' '}
                ({returnOverview.data.counts.completed} completed)
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/super-admin/coins" className="font-medium text-[var(--accent-primary)] hover:underline">
                Manage Coins
              </Link>
              <Link to="/super-admin/coins/reconciliation" className="font-medium text-[var(--accent-primary)] hover:underline">
                Reconciliation
              </Link>
              <Link to="/super-admin/coin-returns" className="font-medium text-[var(--accent-primary)] hover:underline">
                Coin Returns
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        {/* Recently Created Accounts */}
        <Card>
          <CardHeader>
            <CardTitle>Recently Created Accounts</CardTitle>
            <CardDescription>Latest Admin and Player onboarding activity.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentAccounts.length === 0 ? (
              <EmptyState
                title="No Admin or Player accounts yet"
                description="Create an Admin account from Admin Management to begin building the hierarchy."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentAccounts.map((acc) => (
                    <TableRow key={acc.id}>
                      <TableCell>
                        <Link
                          to={
                            acc.role === 'ADMIN'
                              ? `/super-admin/admins/${acc.id}`
                              : `/super-admin/players/${acc.id}`
                          }
                          className="font-medium hover:underline"
                        >
                          {acc.username}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs">{acc.role}</TableCell>
                      <TableCell>
                        <AccountStatusBadge status={acc.status} />
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(acc.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Security Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[var(--status-warning)]" />
              Security Alerts
            </CardTitle>
            <CardDescription>Recent lockouts, MFA failures, and authorization denials.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.securityAlerts.length === 0 ? (
              <EmptyState
                title="No recent security alerts"
                description="Account lockouts, MFA verification failures, and authorization violations will appear here."
              />
            ) : (
              <div className="space-y-2">
                {data.securityAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-mono font-medium text-[var(--text-primary)]">
                        {alert.action}
                      </p>
                      <p className="text-[var(--text-secondary)]">{alert.summary}</p>
                    </div>
                    <span className="shrink-0 text-[var(--text-muted)]">
                      {new Date(alert.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent Administrative Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Administrative Activity</CardTitle>
            <CardDescription>Latest append-only platform audit entries.</CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/super-admin/audit-logs">View Full Audit Log</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentActivity.length === 0 ? (
            <EmptyState title="No audit activity recorded" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentActivity.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono text-xs">{entry.action}</TableCell>
                    <TableCell className="text-xs">
                      {entry.actorUsername ?? 'System'}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {entry.targetType}
                      {entry.targetId ? `:${entry.targetId.slice(0, 12)}` : ''}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {new Date(entry.createdAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
