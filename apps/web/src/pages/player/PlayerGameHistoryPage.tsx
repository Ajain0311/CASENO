import { useState } from 'react';
import { History, Info, Trophy } from 'lucide-react';
import type {
  GameSessionLifecycleStatus,
  PlayerGameHistoryItemDto,
} from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  usePlayerGameHistoryQuery,
  usePlayerGamesQuery,
  usePlayerGameStatsQuery,
} from '@/hooks/usePlayer';

function statusBadgeVariant(status: GameSessionLifecycleStatus) {
  switch (status) {
    case 'COMPLETED':
      return 'success' as const;
    case 'INVALIDATED':
      return 'danger' as const;
    case 'ABANDONED':
    case 'EXPIRED':
      return 'warning' as const;
    default:
      return 'neutral' as const;
  }
}

export function PlayerGameHistoryPage() {
  const [gameIdFilter, setGameIdFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<PlayerGameHistoryItemDto | null>(
    null,
  );

  const gamesQuery = usePlayerGamesQuery({ page: 1, pageSize: 50 });
  const statsQuery = usePlayerGameStatsQuery();
  const historyQuery = usePlayerGameHistoryQuery({
    page,
    pageSize: 15,
    ...(gameIdFilter ? { gameId: gameIdFilter } : {}),
    ...(statusFilter
      ? { status: statusFilter as GameSessionLifecycleStatus }
      : {}),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          <History className="h-6 w-6 text-[var(--player-accent-electric)]" />
          Game History & Personal Records
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Review your past free-play sessions, personal high scores, and server validation statuses.
          Scores remain strictly non-monetary and independent of wallet coins.
        </p>
      </div>

      {/* Per-Game Stats Overview */}
      {statsQuery.data && statsQuery.data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {statsQuery.data.map((st) => (
            <Card key={st.gameId}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{st.gameName}</CardTitle>
                <CardDescription className="text-xs">
                  {st.sessionsCompleted} completed / {st.sessionsStarted} started
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <Trophy className="h-3.5 w-3.5 text-[var(--status-gold)]" aria-hidden="true" />
                  Best:{' '}
                  <strong className="font-mono text-[var(--text-primary)]">
                    {Math.max(st.bestVerifiedScore, st.bestReportedScore)}
                  </strong>
                </div>
                <span className="font-mono text-[var(--text-muted)]">
                  {Math.round(st.totalDurationSeconds / 60)}m total
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters & Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Session History</CardTitle>
            <CardDescription>Only sessions belonging to your Player account.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={gameIdFilter}
              onChange={(e) => {
                setGameIdFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by game"
              className="h-8 text-xs"
            >
              <option value="">All Games</option>
              {(gamesQuery.data?.items ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by session status"
              className="h-8 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="ABANDONED">Abandoned</option>
              <option value="EXPIRED">Expired</option>
              <option value="INVALIDATED">Invalidated</option>
              <option value="ACTIVE">Active</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {historyQuery.isLoading ? (
            <LoadingState message="Loading game history..." />
          ) : historyQuery.isError ? (
            <ErrorState
              message="Unable to load game session history."
              onRetry={() => void historyQuery.refetch()}
            />
          ) : !historyQuery.data?.items.length ? (
            <EmptyState
              title="No game sessions yet"
              description="Play any free-play game in the lobby to track scores and records here."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Game</TableHead>
                    <TableHead>Difficulty</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Validation</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historyQuery.data.items.map((item) => (
                    <TableRow key={item.sessionId}>
                      <TableCell className="font-medium">
                        {item.gameName}
                        {item.isPersonalBest && (
                          <Badge variant="warning" className="ml-2 text-[10px]">
                            Best
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="capitalize">{item.difficulty}</TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                      </TableCell>
                      <TableCell className="font-mono">
                        {item.score !== null ? item.score : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            item.validationStatus === 'VERIFIED'
                              ? 'success'
                              : item.validationStatus === 'REJECTED'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {item.validationStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {new Date(item.startedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedItem(item)}
                        >
                          <Info className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {historyQuery.data.pagination &&
                historyQuery.data.pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">
                      Page {historyQuery.data.pagination.page} of{' '}
                      {historyQuery.data.pagination.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page >= historyQuery.data.pagination.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
        title={selectedItem ? `${selectedItem.gameName} Session Detail` : 'Session Detail'}
      >
        {selectedItem && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-3">
              <div>
                <p className="text-[var(--text-muted)]">Reference</p>
                <p className="font-mono text-[var(--text-primary)]">{selectedItem.referenceCode}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Difficulty</p>
                <p className="capitalize text-[var(--text-primary)]">{selectedItem.difficulty}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Validated Score</p>
                <p className="font-mono text-[var(--text-primary)]">
                  {selectedItem.score ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Duration</p>
                <p className="font-mono text-[var(--text-primary)]">
                  {selectedItem.durationSeconds !== null
                    ? `${selectedItem.durationSeconds}s`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Engine / Config</p>
                <p className="font-mono text-[var(--text-primary)]">
                  v{selectedItem.engineVersion} / cfg v{selectedItem.configVersion}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Validation Status</p>
                <p className="font-semibold text-[var(--text-primary)]">
                  {selectedItem.validationStatus}
                </p>
              </div>
            </div>
            {selectedItem.validationNotes && (
              <p className="text-[var(--text-secondary)]">{selectedItem.validationNotes}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
