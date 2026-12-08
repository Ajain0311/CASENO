import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { createSeededRng } from '@caseno/shared/gaming';
import {
  checkTicTacToeWinner,
  chooseTicTacToeAiMove,
  sanitizeTicTacToeConfig,
  type TicTacToeCell,
  type TicTacToeMark,
} from '@caseno/shared/gaming/tic-tac-toe';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GameEngineProps } from '../core/types';
import { gameSounds } from '../shared/sound';

export default function TicTacToeGame({
  seed,
  difficulty,
  configSnapshot,
  paused,
  muted,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const config = useMemo(
    () => sanitizeTicTacToeConfig(configSnapshot, difficulty),
    [configSnapshot, difficulty],
  );
  const aiMark: TicTacToeMark = config.playerMark === 'X' ? 'O' : 'X';
  const rngRef = useRef(createSeededRng(`${seed}:ttt-ai`));

  const initBoard = useCallback((): TicTacToeCell[] => {
    rngRef.current = createSeededRng(`${seed}:ttt-ai`);
    const next: TicTacToeCell[] = Array.from({ length: 9 }, () => null);
    if (config.firstTurn === 'computer') {
      const aiIdx = chooseTicTacToeAiMove(next, aiMark, config.aiLevel, rngRef.current);
      if (aiIdx !== null) next[aiIdx] = aiMark;
    }
    return next;
  }, [seed, config.firstTurn, config.aiLevel, aiMark]);

  const [board, setBoard] = useState<TicTacToeCell[]>(() => initBoard());
  const [playerMoves, setPlayerMoves] = useState<number[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const resetLocal = useCallback(() => {
    setBoard(initBoard());
    setPlayerMoves([]);
    setElapsedSeconds(0);
    setSubmitted(false);
    onScoreChange(0);
  }, [initBoard, onScoreChange]);

  useEffect(() => {
    resetLocal();
  }, [resetLocal]);

  useEffect(() => {
    if (paused || submitted) return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, submitted]);

  const result = checkTicTacToeWinner(board);

  const handleCellClick = (index: number) => {
    if (paused || submitted || board[index] !== null || result.winner || result.isDraw) {
      return;
    }
    gameSounds.click(muted);
    const nextBoard = [...board];
    nextBoard[index] = config.playerMark;
    const nextPlayerMoves = [...playerMoves, index];

    const afterPlayer = checkTicTacToeWinner(nextBoard);
    if (!afterPlayer.winner && !afterPlayer.isDraw) {
      const aiMove = chooseTicTacToeAiMove(nextBoard, aiMark, config.aiLevel, rngRef.current);
      if (aiMove !== null) nextBoard[aiMove] = aiMark;
    }

    const finalState = checkTicTacToeWinner(nextBoard);
    setBoard(nextBoard);
    setPlayerMoves(nextPlayerMoves);

    if (finalState.winner || finalState.isDraw) {
      const mult = config.aiLevel === 'hard' ? 3 : config.aiLevel === 'medium' ? 2 : 1;
      let score = 20;
      if (finalState.winner === config.playerMark) {
        score = (300 + (5 - Math.min(5, nextPlayerMoves.length)) * 40) * mult;
        gameSounds.win(muted);
      } else if (finalState.isDraw) {
        score = 100 * mult;
        gameSounds.score(muted);
      } else {
        gameSounds.gameOver(muted);
      }
      onScoreChange(score);
      setSubmitted(true);
      onComplete({
        playerMoves: nextPlayerMoves,
        reportedScore: score,
        elapsedSeconds,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            You: <strong className="font-mono text-[var(--player-accent-electric)]">{config.playerMark}</strong>
          </span>
          <span>
            AI Strategy: <strong className="capitalize text-[var(--text-primary)]">{config.aiLevel}</strong>
          </span>
          <span>
            Turns: <strong className="font-mono text-[var(--text-primary)]">{playerMoves.length}</strong>
          </span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={resetLocal} disabled={submitted}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Match
        </Button>
      </div>

      <div className="mx-auto grid max-w-xs grid-cols-3 gap-2.5">
        {board.map((cell, idx) => {
          const isWinCell = result.line?.includes(idx) ?? false;
          return (
            <button
              key={idx}
              type="button"
              disabled={paused || submitted || cell !== null}
              aria-label={`Row ${Math.floor(idx / 3) + 1} Column ${(idx % 3) + 1}: ${cell ?? 'Empty'}`}
              onClick={() => handleCellClick(idx)}
              className={cn(
                'flex aspect-square items-center justify-center rounded-[var(--radius-lg)] border text-3xl font-bold transition-colors',
                isWinCell
                  ? 'border-[var(--status-success)] bg-[var(--status-success-bg)]/30'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--player-accent-electric)]',
                cell === config.playerMark
                  ? 'text-[var(--player-accent-electric)]'
                  : 'text-amber-400',
              )}
            >
              {cell ?? ''}
            </button>
          );
        })}
      </div>

      <p className="text-center text-xs text-[var(--text-secondary)]">
        {result.winner === config.playerMark
          ? 'You won! Result submitted for server verification.'
          : result.winner === aiMark
            ? 'Computer AI won this round.'
            : result.isDraw
              ? 'Match ended in a draw!'
              : 'Your turn — place your mark on any empty square.'}
      </p>
    </div>
  );
}
