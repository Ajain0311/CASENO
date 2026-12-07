import { useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ListPlayersQuery } from '@caseno/validation';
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
import { useAdminsQuery, useGlobalPlayersQuery } from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';

export function GlobalPlayersPage() {
  const [filters, setFilters] = useState<Partial<ListPlayersQuery>>({
    page: 1,
    pageSize: 20,
    sortBy: 'createdAt',
    sortDir: 'desc',
  });
  const [searchInput, setSearchInput] = useState('');

  const playersQuery = useGlobalPlayersQuery(filters);
  const adminsQuery = useAdminsQuery({ page: 1, pageSize: 100 });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim() || undefined,
    }));
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Global Player Overview</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Read and govern all Player accounts across every Admin network. Player creation
          occurs via the Admin Panel in Phase 4.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <form onSubmit={handleSearch} className="grid gap-3 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search username, display name, email..."
                className="pl-8"
              />
            </div>

            <Select
              value={filters.parentAdminId ?? ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  page: 1,
                  parentAdminId: e.target.value || undefined,
                }))
              }
            >
              <option value="">All Parent Admins</option>
              {adminsQuery.data?.items.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} (@{a.username})
                </option>
              ))}
            </Select>

            <Select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  page: 1,
                  status: (e.target.value || undefined) as ListPlayersQuery['status'],
                }))
              }
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DISABLED">Disabled</option>
              <option value="PENDING">Pending</option>
            </Select>

            <Button type="submit" variant="outline">
              Apply Filters
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {playersQuery.isLoading ? (
            <LoadingState message="Loading global Player directory..." />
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
              description="Players onboarded by Admins in Phase 4+ will appear here."
            />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead>Parent Admin</TableHead>
                    <TableHead>Account Status</TableHead>
                    <TableHead>Effective Status</TableHead>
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
                          to={`/super-admin/players/${player.id}`}
                          className="font-medium hover:underline"
                        >
                          {player.displayName}
                        </Link>
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          @{player.username}
                        </p>
                      </TableCell>
                      <TableCell>
                        {player.parentAdmin ? (
                          <Link
                            to={`/super-admin/admins/${player.parentAdmin.id}`}
                            className="text-xs hover:underline"
                          >
                            {player.parentAdmin.displayName} (@{player.parentAdmin.username})
                          </Link>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">Unlinked</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <AccountStatusBadge status={player.status} />
                      </TableCell>
                      <TableCell>
                        <AccountStatusBadge status={player.effectiveStatus} />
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
                          <Link to={`/super-admin/players/${player.id}`}>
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
