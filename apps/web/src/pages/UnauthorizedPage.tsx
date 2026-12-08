import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { getRoleHomePath, useCurrentUser } from '@/hooks/useAuth';
import { AppShell } from '@/layouts/AppShell';

export function UnauthorizedPage() {
  const { data } = useCurrentUser();
  const returnPath = data ? getRoleHomePath(data.user.role) : '/';

  return (
    <AppShell>
      <div className="mx-auto max-w-md py-12">
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <CardTitle as="h1" className="text-lg">
              Unauthorized Access
            </CardTitle>
            <CardDescription>
              Your account role does not permit access to this workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link to={returnPath}>Return to Authorized Workspace</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
