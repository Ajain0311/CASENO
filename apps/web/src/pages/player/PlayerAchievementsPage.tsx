import { Award, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { usePlayerAchievementsQuery } from '@/hooks/usePlayer';
import { cn } from '@/lib/utils';

export function PlayerAchievementsPage() {
  const query = usePlayerAchievementsQuery();

  if (query.isLoading) {
    return <LoadingState message="Loading non-monetary achievements..." />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        message="Unable to load achievements."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            <Award className="h-6 w-6 text-[var(--status-gold)]" aria-hidden="true" />
            Free-Play Achievements
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track progression milestones unlocked during authorized free-play games.
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-[var(--player-border-glow)] bg-[var(--player-surface-hero)] px-4 py-2.5 text-right">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Non-Monetary Progression Points
          </p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)]">
            {data.totalNonMonetaryPoints} pts
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {data.unlockedCount} of {data.totalCount} unlocked
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
        Achievement points are strictly non-monetary milestones and cannot be transferred,
        redeemed, or converted into virtual wallet coins.
      </div>

      {!data.achievementsEnabled ? (
        <EmptyState
          title="Achievements Paused"
          description="Super Admin configuration currently has achievement tracking paused."
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No Achievements Configured"
          description="Check back once achievements are enabled."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((item) => (
            <Card
              key={item.id}
              className={cn(
                item.unlocked
                  ? 'border-[var(--status-success)]/50 bg-[var(--player-surface-card)]'
                  : 'opacity-80',
              )}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={item.unlocked ? 'success' : 'neutral'}>
                    {item.unlocked ? 'Unlocked' : 'Locked'}
                  </Badge>
                  <span className="font-mono text-xs font-semibold text-[var(--status-gold)]">
                    +{item.points} pts
                  </span>
                </div>
                <CardTitle className="mt-1 flex items-center gap-2 text-base">
                  {item.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  )}
                  {item.title}
                </CardTitle>
                <CardDescription className="text-xs">
                  {item.gameName ? `Game: ${item.gameName}` : 'Platform Milestone'}
                  {item.requiresVerifiedScore ? ' • Requires Server-Verified Run' : ''}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                <p>{item.description}</p>
                {item.unlockedAt && (
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    Unlocked {new Date(item.unlockedAt).toLocaleString()}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
