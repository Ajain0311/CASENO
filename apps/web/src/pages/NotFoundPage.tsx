import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { AppShell } from '@/layouts/AppShell';

export function NotFoundPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-lg space-y-4 py-12 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          404 — Page Not Found
        </h1>
        <EmptyState
          title="Route unavailable"
          description="The requested route does not exist on this platform."
        />
        <Button asChild variant="outline">
          <Link to="/">Return Home</Link>
        </Button>
      </div>
    </AppShell>
  );
}
