import { useState } from 'react';
import { Eye, Search, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ListAdminPlayersQuery } from '@caseno/validation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Select } from '@/components/ui/form-controls';
import { Pagination } from '@/components/ui/pagination';
import { Input } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { AccountStatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useAdminDashboardQuery,
  useAdminPlayersQuery,
} from '@/hooks/useAdmin';
import { ApiClientError } from '@/services/api-client';

export function AdminPlayersPage() {
  const [filters, setFilters] = useState<Partial<ListAdminPlayersQuery>>({
    page: 1,
    pageSize: 20,
    sortBy: 'createdAt',
    sortDir: 'desc',
  });
  const [searchInput, setSearchInput] = useState('');

  const playersQuery = useAdminPlayersQuery(filters);
  const dashboardQuery = useAdminDashboardQuery();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim() || undefined,
    }));
  };

  const counts = dashboardQuery.data?.counts;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">My Players</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage Players assigned exclusively to your Admin hierarchy.
            {counts && (
              <span className="ml-2 font-medium text-[var(--text-primary)]">
                ({counts.playersTotal} / {counts.maxPlayersPerAdmin} used,{' '}
                {counts.remainingCapacity} remaining)
              </span>
            )}
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/admin/players/new">
            <UserPlus className="h-4 w-4" />
            Create Player
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <form onSubmit={handleSearch} className="grid gap-3 md:grid-cols-6">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search username, display name, email, mobile..."
                className="pl-8"
              />
            </div>

            <Select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  page: 1,
                  status: (e.target.value || undefined) as ListAdminPlayersQuery['status'],
                }))
              }
            >
              <option value="">All Account Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="PENDING">Pending</option>
              <option value="DISABLED">Disabled</option>
            </Select>

            <Select
              value={filters.effectiveStatus ?? ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  page: 1,
                  effectiveStatus: (e.target.value ||
                    undefined) as ListAdminPlayersQuery['effectiveStatus'],
                }))
              }
            >
              <option value="">All Effective Statuses</option>
              <option value="ACTIVE">Effective Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="SUSPENDED_BY_ADMIN">Suspended by Parent Admin</option>
            </Select>

            <Select
              value={`${filters.sortBy ?? 'createdAt'}:${filters.sortDir ?? 'desc'}`}
              onChange={(e) => {
                const [sortBy, sortDir] = e.target.value.split(':') as [
                  ListAdminPlayersQuery['sortBy'],
                  ListAdminPlayersQuery['sortDir'],
                ];
                setFilters((prev) => ({ ...prev, page: 1, sortBy, sortDir }));
              }}
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="username:asc">Username (A–Z)</option>
              <option value="lastLoginAt:desc">Recent Login</option>
            </Select>

            <Button type="submit" variant="outline">
              Apply Filters
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {playersQuery.isLoading ? (
            <LoadingState message="Loading your assigned Players..." />
          ) : playersQuery.isError ? (
            <ErrorState
              title="Unable to Load Players"
              message={
                playersQuery.error instanceof ApiClientError
                  ? playersQuery.error.message
                  : 'Database or API unavailable.'
              }
              onRetry={() => void playersQuery.refetch()}
            />
          ) : !playersQuery.data || playersQuery.data.items.length === 0 ? (
            <EmptyState
              title="No Players found"
              description="Create a Player or adjust your search filters."
            />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Password State</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {playersQuery.data.items.map((player) => (
                    <TableRow key={player.id}>
                      <TableCell>
                        <Link
                          to={`/admin/players/${player.id}`}
                          className="font-medium hover:underline"
                        >
                          {player.displayName}
                        </Link>
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          @{player.username}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        <div>{player.email ?? '—'}</div>
                        <div>{player.mobileNumber ?? '—'}</div>
                      </TableCell>
                      <TableCell>
                        <AccountStatusBadge status={player.effectiveStatus} />
                      </TableCell>
                      <TableCell>
                        {player.mustChangePassword ? (
                          <Badge variant="warning">Temp Password</Badge>
                        ) : (
                          <Badge variant="neutral">Configured</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {player.lastLoginAt
                          ? new Date(player.lastLoginAt).toLocaleString()
                          : 'Never'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(player.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/admin/players/${player.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Pagination
                pagination={playersQuery.data.pagination}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
