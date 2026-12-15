import { Coins, ShieldCheck, UserPlus, Users, Wrench } from 'lucide-react';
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
import { useAdminDashboardQuery } from '@/hooks/useAdmin';
import { useAdminCoinOverviewQuery } from '@/hooks/useCoins';
import { useAdminCoinReturnOverviewQuery } from '@/hooks/useCoinReturns';
import { formatCoinAmount } from '@/services/coins.service';
import { ApiClientError } from '@/services/api-client';

export function AdminDashboardPage() {
  const query = useAdminDashboardQuery();
  const coinOverview = useAdminCoinOverviewQuery();
  const returnOverview = useAdminCoinReturnOverviewQuery();

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx}>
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
    return (
      <ErrorState
        title="Admin Dashboard Unavailable"
        message={
          query.error instanceof ApiClientError
            ? query.error.message
            : 'Unable to load dashboard metrics. Ensure PostgreSQL is configured.'
        }
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">Admin Overview</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Assigned Player capacity, account status, and scoped security activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={data.counts.maintenanceMode ? 'warning' : 'success'}>
            <Wrench className="h-3 w-3" />
            Maintenance: {data.counts.maintenanceMode ? 'Active' : 'Off'}
          </Badge>
          {data.counts.creationEnabled && data.counts.remainingCapacity > 0 && (
            <Button asChild size="sm">
              <Link to="/admin/players/new">
                <UserPlus className="h-3.5 w-3.5" />
                Create Player
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* KPI Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Assigned Players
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
            <CardDescription>Player Capacity</CardDescription>
            <CardTitle className="text-2xl">
              {data.counts.remainingCapacity} left
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            <span>
              {data.counts.playersTotal} / {data.counts.maxPlayersPerAdmin} used • Creation:{' '}
              {data.counts.creationEnabled ? 'Open' : 'Paused'}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Account
            </CardDescription>
            <CardTitle className="text-base">{data.adminAccount.displayName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-[var(--text-secondary)]">
            <div>@{data.adminAccount.username}</div>
            <div>
              Parent:{' '}
              {data.parentSuperAdmin
                ? `${data.parentSuperAdmin.displayName} (@${data.parentSuperAdmin.username})`
                : 'Super Admin'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5" />
              Virtual Coin Balance
            </CardDescription>
            {coinOverview.isLoading ? (
              <Skeleton className="h-6 w-28" />
            ) : coinOverview.isError || !coinOverview.data ? (
              <CardTitle className="text-base text-[var(--status-danger-fg)]">Unavailable</CardTitle>
            ) : (
              <CardTitle className="text-base tabular-nums">
                {formatCoinAmount(coinOverview.data.ownWallet.balance)} {coinOverview.data.policy.coinSymbol}
              </CardTitle>
            )}
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
            {coinOverview.isLoading ? (
              <Skeleton className="h-4 w-44" />
            ) : coinOverview.isError || !coinOverview.data ? (
              <div className="flex items-center justify-between gap-2">
                <span>Unable to load coin wallet overview.</span>
                <Button size="sm" variant="outline" onClick={() => void coinOverview.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <p>
                Assigned Players Total: {formatCoinAmount(coinOverview.data.assignedPlayersTotalBalance)}{' '}
                {coinOverview.data.policy.coinSymbol}
              </p>
            )}
            {returnOverview.isLoading ? (
              <Skeleton className="h-4 w-36" />
            ) : returnOverview.isError || !returnOverview.data ? (
              <div className="flex items-center justify-between gap-2">
                <span>Return queue unavailable.</span>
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
              <Link to="/admin/coins" className="font-medium text-[var(--accent-primary)] hover:underline">
                Allocate Coins
              </Link>
              <Link to="/admin/coin-returns" className="font-medium text-[var(--accent-primary)] hover:underline">
                Return Queue
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recently Created Players</CardTitle>
              <CardDescription>Latest Players assigned to your network.</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/players">All Players</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentPlayers.length === 0 ? (
              <EmptyState
                title="No Players created yet"
                description="Use Create Player to onboard a Player under your Admin account."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentPlayers.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link
                          to={`/admin/players/${p.id}`}
                          className="font-medium hover:underline"
                        >
                          {p.displayName}
                        </Link>
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          @{p.username}
                        </p>
                      </TableCell>
                      <TableCell>
                        <AccountStatusBadge status={p.effectiveStatus} />
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Security Activity</CardTitle>
            <CardDescription>
              Logins, password updates, and session events for your scope.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentSecurityActivity.length === 0 ? (
              <EmptyState title="No recent security events" />
            ) : (
              <div className="space-y-2 text-xs">
                {data.recentSecurityActivity.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <div>
                      <span className="font-mono font-medium">{item.action}</span>
                      <span className="ml-2 text-[var(--text-secondary)]">
                        {item.actorUsername ?? 'System'}
                      </span>
                    </div>
                    <span className="text-[var(--text-muted)]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Player Account Activity</CardTitle>
            <CardDescription>
              Latest Player onboarding, profile, and status updates.
            </CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/activity">Full Activity Log</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentPlayerActivity.length === 0 ? (
            <EmptyState title="No Player activity recorded yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Target Player</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentPlayerActivity.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono text-xs">{entry.action}</TableCell>
                    <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                      {entry.targetId ?? '—'}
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
