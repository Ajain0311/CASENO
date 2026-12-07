import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { AppShell } from '@/layouts/AppShell';

export function NotFoundPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-lg space-y-4 py-12 text-center">
        <EmptyState
          title="Page Not Found"
          description="The requested route does not exist on this platform."
        />
        <Button asChild variant="outline">
          <Link to="/">Return Home</Link>
        </Button>
      </div>
    </AppShell>
  );
}
