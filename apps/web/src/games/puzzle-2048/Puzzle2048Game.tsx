import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Send } from 'lucide-react';
import {
  create2048SessionRunner,
  sanitizePuzzle2048Config,
  type Direction2048,
  type Puzzle2048State,
} from '@caseno/shared/gaming/puzzle-2048';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GameEngineProps } from '../core/types';
import { gameSounds } from '../shared/sound';

function tileClass(val: number): string {
  if (val === 0) return 'bg-[var(--bg-surface-muted)] text-transparent';
  if (val === 2) return 'bg-slate-200 text-slate-900';
  if (val === 4) return 'bg-amber-100 text-slate-900';
  if (val === 8) return 'bg-orange-400 text-white';
  if (val === 16) return 'bg-orange-500 text-white';
  if (val === 32) return 'bg-rose-500 text-white';
  if (val === 64) return 'bg-rose-600 text-white';
  if (val === 128) return 'bg-amber-400 text-slate-950';
  if (val === 256) return 'bg-amber-500 text-slate-950';
  if (val === 512) return 'bg-yellow-500 text-slate-950';
  if (val === 1024) return 'bg-emerald-500 text-white';
  return 'bg-indigo-600 text-white';
}

export default function Puzzle2048Game({
  seed,
  difficulty,
  configSnapshot,
  paused,
  muted,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const config = useMemo(
    () => sanitizePuzzle2048Config(configSnapshot, difficulty),
    [configSnapshot, difficulty],
  );

  const runnerRef = useRef(create2048SessionRunner(seed, config));
  const [state, setState] = useState<Puzzle2048State>(() => runnerRef.current.getState());
  const [moves, setMoves] = useState<Direction2048[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const resetLocal = useCallback(() => {
    runnerRef.current = create2048SessionRunner(seed, config);
    setState(runnerRef.current.getState());
    setMoves([]);
    setElapsedSeconds(0);
    setSubmitted(false);
  }, [seed, config]);

  useEffect(() => {
    resetLocal();
  }, [resetLocal]);

  useEffect(() => {
    onScoreChange(state.score);
  }, [state.score, onScoreChange]);

  useEffect(() => {
    if (paused || state.gameOver || submitted) return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, state.gameOver, submitted]);

  const performMove = useCallback(
    (direction: Direction2048) => {
      if (paused || state.gameOver || submitted) return;
      const res = runnerRef.current.step(direction);
      if (!res.changed) return;
      const nextMoves = [...moves, direction];
      setMoves(nextMoves);
      setState(res.state);
      if (res.state.gameOver) {
        if (res.state.won) gameSounds.win(muted);
        else gameSounds.gameOver(muted);
        setSubmitted(true);
        onComplete({
          moves: nextMoves,
          reportedScore: res.state.score,
          elapsedSeconds,
        });
      } else if (res.state.score > state.score) {
        gameSounds.score(muted);
      } else {
        gameSounds.click(muted);
      }
    },
    [paused, state.gameOver, state.score, submitted, moves, muted, elapsedSeconds, onComplete],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || submitted) return;
      let dir: Direction2048 | null = null;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = 'UP';
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = 'DOWN';
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = 'LEFT';
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = 'RIGHT';
      if (dir) {
        e.preventDefault();
        performMove(dir);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performMove, paused, submitted]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Grid:{' '}
            <strong className="font-mono text-[var(--text-primary)]">
              {config.gridSize}×{config.gridSize}
            </strong>
          </span>
          <span>
            Target: <strong className="font-mono text-[var(--text-primary)]">{config.targetTile}</strong>
          </span>
          <span>
            Max Tile: <strong className="font-mono text-[var(--text-primary)]">{state.maxTile}</strong>
          </span>
          <span>
            Moves: <strong className="font-mono text-[var(--text-primary)]">{state.moves}</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={resetLocal} disabled={submitted}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Board
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            disabled={submitted || moves.length === 0}
            onClick={() => {
              setSubmitted(true);
              onComplete({
                moves,
                reportedScore: state.score,
                elapsedSeconds,
              });
            }}
          >
            <Send className="h-3.5 w-3.5" />
            Finish & Submit
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-sm">
        <div
          role="application"
          aria-label="2048 tile board"
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            const t = e.changedTouches[0];
            touchStartRef.current = null;
            if (!start || !t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
            if (Math.abs(dx) > Math.abs(dy)) performMove(dx > 0 ? 'RIGHT' : 'LEFT');
            else performMove(dy > 0 ? 'DOWN' : 'UP');
          }}
          style={{
            gridTemplateColumns: `repeat(${config.gridSize}, minmax(0, 1fr))`,
          }}
          className="grid touch-none gap-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
        >
          {state.board.flatMap((row, r) =>
            row.map((val, c) => (
              <div
                key={`${r}-${c}`}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-[var(--radius-md)] font-mono font-bold transition-colors',
                  config.gridSize >= 5 ? 'text-base sm:text-lg' : 'text-lg sm:text-xl',
                  tileClass(val),
                )}
              >
                {val > 0 ? val : ''}
              </div>
            )),
          )}
        </div>

        {/* Accessible mobile & pointer direction controls */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div />
          <Button type="button" variant="outline" size="sm" aria-label="Slide up" onClick={() => performMove('UP')} disabled={paused || submitted}>
            <ArrowUp className="h-4 w-4" />
          </Button>
          <div />
          <Button type="button" variant="outline" size="sm" aria-label="Slide left" onClick={() => performMove('LEFT')} disabled={paused || submitted}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="sm" aria-label="Slide down" onClick={() => performMove('DOWN')} disabled={paused || submitted}>
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="sm" aria-label="Slide right" onClick={() => performMove('RIGHT')} disabled={paused || submitted}>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
