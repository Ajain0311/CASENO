import { Gamepad2, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAdminGameActivityQuery } from '@/hooks/useAdmin';

export function AdminGameActivityPage() {
  const query = useAdminGameActivityQuery();

  if (query.isLoading) {
    return <LoadingState message="Loading assigned player game activity..." />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        message="Unable to load game activity for your assigned players."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          <Gamepad2 className="h-6 w-6 text-[var(--accent-primary)]" />
          Assigned Players — Game Activity
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Read-only summary of free-play game sessions and validation status for Players directly
          assigned to your Admin hierarchy.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Sessions</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.counts.totalSessions}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed</CardDescription>
            <CardTitle className="font-mono text-2xl text-[var(--status-success)]">
              {data.counts.completedSessions}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active / Paused</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {data.counts.activeOrPausedSessions}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Validation Failures</CardDescription>
            <CardTitle className="flex items-center gap-2 font-mono text-2xl text-[var(--status-danger)]">
              <ShieldAlert className="h-5 w-5" />
              {data.counts.validationFailures}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {data.recentlyPlayedGames.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recently Played Titles</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {data.recentlyPlayedGames.map((g) => (
              <div
                key={g.gameId}
                className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs"
              >
                <span className="font-medium text-[var(--text-primary)]">{g.gameName}</span>
                <Badge variant="neutral">{g.sessionCount} sessions</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Player Game Sessions (Read-Only)</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentSessions.length === 0 ? (
            <EmptyState
              title="No sessions recorded yet"
              description="Your assigned Players have not launched any free-play sessions yet."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Player</TableHead>
                  <TableHead>Game</TableHead>
                  <TableHead>Difficulty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Validation</TableHead>
                  <TableHead>Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentSessions.map((s) => (
                  <TableRow key={s.sessionId}>
                    <TableCell>
                      <Link
                        to={`/admin/players/${s.playerUserId}`}
                        className="font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        {s.playerDisplayName} ({s.playerUsername})
                      </Link>
                    </TableCell>
                    <TableCell>{s.gameName}</TableCell>
                    <TableCell className="capitalize">{s.difficulty}</TableCell>
                    <TableCell>
                      <Badge variant="neutral">{s.status}</Badge>
                    </TableCell>
                    <TableCell className="font-mono">{s.score ?? '—'}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          s.validationStatus === 'VERIFIED'
                            ? 'success'
                            : s.validationStatus === 'REJECTED'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {s.validationStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {new Date(s.startedAt).toLocaleString()}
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
