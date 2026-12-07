import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import {
  updateOwnAdminProfileSchema,
  type UpdateOwnAdminProfileInput,
} from '@caseno/validation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { AccountStatusBadge } from '@/components/ui/status-badge';
import {
  useAdminProfileQuery,
  useUpdateOwnAdminProfileMutation,
} from '@/hooks/useAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function AdminProfilePage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const profileQuery = useAdminProfileQuery();
  const updateMutation = useUpdateOwnAdminProfileMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateOwnAdminProfileInput>({
    resolver: zodResolver(updateOwnAdminProfileSchema),
  });

  useEffect(() => {
    if (profileQuery.data) {
      reset({
        displayName: profileQuery.data.displayName,
        email: profileQuery.data.email ?? '',
        mobileNumber: profileQuery.data.mobileNumber ?? '',
      });
    }
  }, [profileQuery.data, reset]);

  if (profileQuery.isLoading) {
    return <LoadingState message="Loading Admin profile..." />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Profile Unavailable"
        message={
          profileQuery.error instanceof ApiClientError
            ? profileQuery.error.message
            : 'Unable to load profile.'
        }
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data;

  const onSubmit = async (values: UpdateOwnAdminProfileInput) => {
    await updateMutation.mutateAsync(values);
    pushToast({ title: 'Profile updated', variant: 'success' });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Admin Profile</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Update permitted profile information. Role, parent Super Admin, and account
          status cannot be modified by Admins.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <UserCircle2 className="h-4 w-4 text-[var(--accent-primary)]" />
              @{profile.username}
            </CardTitle>
            <AccountStatusBadge status={profile.status} />
          </div>
          <CardDescription>
            Role: <Badge variant="neutral">{profile.role}</Badge> • Parent:{' '}
            {profile.parentSuperAdmin
              ? `${profile.parentSuperAdmin.displayName} (@${profile.parentSuperAdmin.username})`
              : 'Super Admin'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {updateMutation.error && (
              <ErrorState
                title="Update Failed"
                message={
                  updateMutation.error instanceof ApiClientError
                    ? updateMutation.error.message
                    : 'Unable to save profile.'
                }
              />
            )}

            <div className="space-y-1">
              <Label htmlFor="own-display-name">Display Name</Label>
              <Input id="own-display-name" {...register('displayName')} />
              {errors.displayName && (
                <p className="text-xs text-[var(--status-danger)]">
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="own-email">Email (Optional)</Label>
                <Input id="own-email" type="email" {...register('email')} />
                {errors.email && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.email.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="own-mobile">Mobile Number (Optional)</Label>
                <Input id="own-mobile" {...register('mobileNumber')} />
                {errors.mobileNumber && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.mobileNumber.message}
                  </p>
                )}
              </div>
            </div>

            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Profile'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
