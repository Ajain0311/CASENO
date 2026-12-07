import { KeyRound, Laptop, Shield } from 'lucide-react';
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
import { AccountStatusBadge } from '@/components/ui/status-badge';
import { useCurrentUser } from '@/hooks/useAuth';

export function ProfilePage() {
  const { data } = useCurrentUser();
  const user = data?.user;

  if (!user) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Super Admin Profile</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Authenticated primary account identity and security shortcuts.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{user.displayName}</CardTitle>
            <AccountStatusBadge status={user.status} />
          </div>
          <CardDescription className="font-mono">@{user.username}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Role</p>
            <Badge variant="neutral">{user.role}</Badge>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">MFA Enabled</p>
            <Badge variant={user.mfaEnabled ? 'success' : 'warning'}>
              {user.mfaEnabled ? 'Enabled' : 'Not Enrolled'}
            </Badge>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Email</p>
            <p>{user.email ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Last Login</p>
            <p>
              {user.lastLoginAt
                ? new Date(user.lastLoginAt).toLocaleString()
                : 'Current session'}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link to="/change-password">
            <KeyRound className="h-3.5 w-3.5" />
            Change Password
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/sessions">
            <Laptop className="h-3.5 w-3.5" />
            Manage Sessions
          </Link>
        </Button>
        {!user.mfaEnabled && (
          <Button asChild size="sm">
            <Link to="/mfa-enroll">
              <Shield className="h-3.5 w-3.5" />
              Enroll MFA
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
