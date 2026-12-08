import { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import type { FreePlayDifficulty, PlayerGameDetailDto } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export interface AuthorizedGameSessionBoundary {
  sessionId: string;
  configVersion: number;
  difficulty: FreePlayDifficulty;
  expiresAt: string;
}

interface GameLaunchShellProps {
  game: PlayerGameDetailDto;
  selectedDifficulty: FreePlayDifficulty;
  authorizedSession?: AuthorizedGameSessionBoundary | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

/**
 * Reusable Game Launch Architecture Foundation prepared for Phase 8.
 * Enforces strictly server-authorized game sessions; never generates fake
 * results, client-authoritative sessions, or ledger mutations in Phase 7.
 */
export function GameLaunchShell({
  game,
  selectedDifficulty,
  authorizedSession = null,
  loading = false,
  error = null,
  onRetry,
}: GameLaunchShellProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      // Gracefully ignore browser fullscreen permission refusals
    }
  };

  return (
    <section
      ref={containerRef}
      aria-label="Free-play game launch container"
      className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <Gamepad2 className="h-4 w-4 text-[var(--player-accent-electric)]" />
          <span className="font-semibold text-[var(--text-primary)]">{game.name}</span>
          <Badge variant="neutral" className="capitalize">
            {selectedDifficulty}
          </Badge>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            cfg v{game.configVersion}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowInstructions((v) => !v)}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Instructions
          </Button>
          {authorizedSession && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Resume' : 'Pause'}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void toggleFullscreen()}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {fullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
          {authorizedSession && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setExitConfirmOpen(true)}
            >
              <X className="h-3.5 w-3.5" />
              Exit
            </Button>
          )}
        </div>
      </div>

      {showInstructions && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">Free-Play Instructions</p>
          <p className="mt-1">
            {game.instructions ?? game.instructionsNotice}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Session cap: {game.maxSessionDurationMinutes} minutes •{' '}
            {game.transparentMechanicsNotice}
          </p>
        </div>
      )}

      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-6 text-center">
        {loading ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Preparing authorized game session...
          </p>
        ) : error ? (
          <div className="max-w-md space-y-2">
            <AlertTriangle className="mx-auto h-7 w-7 text-[var(--status-danger)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Session Recovery Required
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            {onRetry && (
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Connection
              </Button>
            )}
          </div>
        ) : game.maintenanceMode ? (
          <div className="max-w-md space-y-2">
            <Badge variant="warning">Scheduled Maintenance</Badge>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Game Under Maintenance
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              This title is temporarily unavailable while configuration updates are reviewed.
            </p>
          </div>
        ) : !game.isPlayable || !authorizedSession ? (
          <div className="max-w-md space-y-2.5">
            <Badge variant="neutral">Coming Soon • Phase 8 Engine Boundary</Badge>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Server-Authoritative Engine Launching in Phase 8
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              This launch shell is wired for Phase 8 server-authorized sessions ({game.slug},
              difficulty <span className="font-medium capitalize">{selectedDifficulty}</span>,
              config v{game.configVersion}). Free-play rounds and virtual coin settlements
              only execute after Phase 8 engine verification.
            </p>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={exitConfirmOpen}
        onOpenChange={setExitConfirmOpen}
        title="Exit Game Session?"
        description="Your active free-play session state will close safely."
        confirmLabel="Exit Game"
        onConfirm={() => {
          setPaused(false);
        }}
      />
    </section>
  );
}
