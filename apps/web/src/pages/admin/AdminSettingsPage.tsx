import { Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useAdminEffectiveSettingsQuery } from '@/hooks/useAdmin';
import { ApiClientError } from '@/services/api-client';

export function AdminSettingsPage() {
  const query = useAdminEffectiveSettingsQuery();

  if (query.isLoading) {
    return <LoadingState message="Loading effective platform limits..." />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Settings Unavailable"
        message={
          query.error instanceof ApiClientError
            ? query.error.message
            : 'Unable to load effective platform settings.'
        }
        onRetry={() => void query.refetch()}
      />
    );
  }

  const s = query.data;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Account Settings (Read-Only)</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Platform-wide limits and business rules configured by the Super Admin. Admins
          cannot override global settings.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--accent-primary)]" />
            Player Onboarding & Capacity Limits
          </CardTitle>
          <CardDescription>{s.capacityRuleNote}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Maximum Players Per Admin</p>
            <p className="font-mono font-medium">{s.maxPlayersPerAdmin}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Player Creation Available</p>
            <Badge variant={s.creationEnabled ? 'success' : 'warning'}>
              {s.creationEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Permitted Username Length</p>
            <p className="font-mono">
              {s.minUsernameLength} – {s.maxUsernameLength} characters
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Default New Player Status</p>
            <Badge variant="neutral">{s.defaultPlayerStatus}</Badge>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Platform Maintenance Mode</p>
            <Badge variant={s.maintenanceMode ? 'warning' : 'success'}>
              {s.maintenanceMode ? 'Active' : 'Off'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Future Virtual Coin & Return Policies (Phases 5–6)</CardTitle>
          <CardDescription>
            Preview of configured operational bounds for upcoming phases.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Virtual Coin Unit</p>
            <p>
              {s.virtualCoinDisplayName} ({s.virtualCoinSymbol})
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Daily Allocation Limit</p>
            <p className="font-mono">{s.dailyAdminAllocationLimit.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Allocation Bounds</p>
            <p className="font-mono">
              {s.minAllocationAmount.toLocaleString()} –{' '}
              {s.maxAllocationAmount.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Return Request Bounds</p>
            <p className="font-mono">
              {s.minReturnAmount.toLocaleString()} – {s.maxReturnAmount.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Return Approval Required</p>
            <p>{s.returnApprovalRequired ? 'Yes' : 'No'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              Attachment / Remarks Required
            </p>
            <p>
              Attachment: {s.returnAttachmentRequired ? 'Yes' : 'Optional'} • Remarks:{' '}
              {s.returnRemarksRequired ? 'Yes' : 'Optional'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
