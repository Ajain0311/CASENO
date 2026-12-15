import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Copy, Eye, Plus, Search } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  createAdminSchema,
  type CreateAdminInput,
  type ListAdminsQuery,
} from '@caseno/validation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { PasswordInput } from '@/components/ui/password-input';
import { Input, Label } from '@/components/ui/primitives';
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
import { useAdminsQuery, useCreateAdminMutation } from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function AdminListPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [filters, setFilters] = useState<Partial<ListAdminsQuery>>({
    page: 1,
    pageSize: 20,
    sortBy: 'createdAt',
    sortDir: 'desc',
  });
  const [searchInput, setSearchInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [generatedPasswordOnce, setGeneratedPasswordOnce] = useState<string | null>(null);

  const adminsQuery = useAdminsQuery(filters);
  const createMutation = useCreateAdminMutation();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateAdminInput>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: {
      username: '',
      displayName: '',
      generateTemporaryPassword: true,
      temporaryPassword: '',
      confirmPassword: '',
      email: '',
      mobileNumber: '',
      status: 'ACTIVE',
      adminNotes: '',
    },
  });

  const generateTemp = watch('generateTemporaryPassword');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, page: 1, search: searchInput.trim() || undefined }));
  };

  const onCreateSubmit = async (values: CreateAdminInput) => {
    try {
      const result = await createMutation.mutateAsync(values);
      pushToast({
        title: 'Admin Created',
        description: `Admin "${result.admin.username}" created under your hierarchy.`,
        variant: 'success',
      });
      if (result.generatedTemporaryPassword) {
        setGeneratedPasswordOnce(result.generatedTemporaryPassword);
      } else {
        setCreateOpen(false);
        reset();
      }
    } catch {
      // Handled via error UI
    }
  };

  const closeCreateModal = (open: boolean) => {
    setCreateOpen(open);
    if (!open) {
      setGeneratedPasswordOnce(null);
      reset();
      createMutation.reset();
    }
  };

  const createError =
    createMutation.error instanceof ApiClientError
      ? createMutation.error.message
      : createMutation.error
        ? 'Failed to create Admin account.'
        : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">Admin Management</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Provision and manage Admin accounts assigned to your Super Admin hierarchy.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Create Admin
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <form
            onSubmit={handleSearchSubmit}
            className="grid gap-3 md:grid-cols-5"
          >
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search username, name, email, mobile..."
                className="pl-8"
              />
            </div>

            <Select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  page: 1,
                  status: (e.target.value || undefined) as ListAdminsQuery['status'],
                }))
              }
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DISABLED">Disabled</option>
            </Select>

            <Select
              value={`${filters.sortBy ?? 'createdAt'}:${filters.sortDir ?? 'desc'}`}
              onChange={(e) => {
                const [sortBy, sortDir] = e.target.value.split(':') as [
                  ListAdminsQuery['sortBy'],
                  ListAdminsQuery['sortDir'],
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
          {adminsQuery.isLoading ? (
            <LoadingState message="Loading Admin accounts..." />
          ) : adminsQuery.isError ? (
            <ErrorState
              title="Unable to Load Admins"
              message={
                adminsQuery.error instanceof ApiClientError
                  ? adminsQuery.error.message
                  : 'Database or API unavailable.'
              }
              onRetry={() => void adminsQuery.refetch()}
            />
          ) : !adminsQuery.data || adminsQuery.data.items.length === 0 ? (
            <EmptyState
              title="No Admin accounts found"
              description="Adjust your search/filters or create a new Admin account."
            />
          ) : (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Admin</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Players</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adminsQuery.data.items.map((admin) => (
                    <TableRow key={admin.id}>
                      <TableCell>
                        <div>
                          <Link
                            to={`/super-admin/admins/${admin.id}`}
                            className="font-medium hover:underline"
                          >
                            {admin.displayName}
                          </Link>
                          <p className="font-mono text-xs text-[var(--text-muted)]">
                            @{admin.username}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        <div>{admin.email ?? '—'}</div>
                        <div>{admin.mobileNumber ?? '—'}</div>
                      </TableCell>
                      <TableCell>
                        <AccountStatusBadge status={admin.status} />
                      </TableCell>
                      <TableCell className="font-mono text-xs">{admin.playerCount}</TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {admin.lastLoginAt
                          ? new Date(admin.lastLoginAt).toLocaleString()
                          : 'Never'}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(admin.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/super-admin/admins/${admin.id}`}>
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
                pagination={adminsQuery.data.pagination}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={createOpen}
        onOpenChange={closeCreateModal}
        title="Create Admin Account"
        description="Parent assignment is derived automatically from your authenticated Super Admin identity. Temporary credentials require change on first login."
      >
        {generatedPasswordOnce ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Copy this generated temporary password now. For security, it will never be
              shown again:
            </p>
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 font-mono text-sm">
              <span className="break-all">{generatedPasswordOnce}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(generatedPasswordOnce);
                  pushToast({ title: 'Temporary password copied', variant: 'success' });
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
            </div>
            <Button className="w-full" onClick={() => closeCreateModal(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-3.5" noValidate>
            {createError && <ErrorState title="Creation Failed" message={createError} />}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="admin-username">Username</Label>
                <Input id="admin-username" {...register('username')} />
                {errors.username && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.username.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="admin-display-name">Display Name</Label>
                <Input id="admin-display-name" {...register('displayName')} />
                {errors.displayName && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.displayName.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="admin-email">Email (Optional)</Label>
                <Input id="admin-email" type="email" {...register('email')} />
                {errors.email && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.email.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="admin-mobile">Mobile (Optional)</Label>
                <Input id="admin-mobile" {...register('mobileNumber')} />
                {errors.mobileNumber && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.mobileNumber.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="admin-status">Initial Account Status</Label>
              <Select id="admin-status" {...register('status')}>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </Select>
            </div>

            <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs">
              <input
                id="generate-temp-pw"
                type="checkbox"
                {...register('generateTemporaryPassword')}
              />
              <Label htmlFor="generate-temp-pw" className="cursor-pointer text-xs">
                Generate cryptographically random temporary password (displayed once)
              </Label>
            </div>

            {!generateTemp && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="admin-temp-pw">Temporary Password</Label>
                  <PasswordInput id="admin-temp-pw" {...register('temporaryPassword')} />
                  {errors.temporaryPassword && (
                    <p className="text-xs text-[var(--status-danger)]">
                      {errors.temporaryPassword.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="admin-confirm-pw">Confirm Password</Label>
                  <PasswordInput id="admin-confirm-pw" {...register('confirmPassword')} />
                  {errors.confirmPassword && (
                    <p className="text-xs text-[var(--status-danger)]">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="admin-notes">Administrative Notes (Optional)</Label>
              <Textarea id="admin-notes" {...register('adminNotes')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => closeCreateModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Admin'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
