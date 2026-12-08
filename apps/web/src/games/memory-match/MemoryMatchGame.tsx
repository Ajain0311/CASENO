import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  Compass,
  Flame,
  Gem,
  Leaf,
  Moon,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Zap,
} from 'lucide-react';
import {
  createMemoryMatchDeck,
  sanitizeMemoryMatchConfig,
  type MemoryCardTheme,
} from '@caseno/shared/gaming/memory-match';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GameEngineProps } from '../core/types';
import { gameSounds } from '../shared/sound';

const TOKEN_VISUALS: Record<
  string,
  { label: string; Icon: typeof Star; color: string }
> = {
  alpha: { label: 'Star', Icon: Star, color: 'text-amber-400' },
  beta: { label: 'Spark', Icon: Sparkles, color: 'text-indigo-400' },
  gamma: { label: 'Bolt', Icon: Zap, color: 'text-yellow-400' },
  delta: { label: 'Gem', Icon: Gem, color: 'text-cyan-400' },
  epsilon: { label: 'Flame', Icon: Flame, color: 'text-rose-400' },
  zeta: { label: 'Leaf', Icon: Leaf, color: 'text-emerald-400' },
  eta: { label: 'Moon', Icon: Moon, color: 'text-violet-400' },
  theta: { label: 'Sun', Icon: Sun, color: 'text-orange-400' },
  iota: { label: 'Compass', Icon: Compass, color: 'text-teal-400' },
  kappa: { label: 'Anchor', Icon: Anchor, color: 'text-sky-400' },
  lambda: { label: 'Shield', Icon: Shield, color: 'text-lime-400' },
  omega: { label: 'Orbit', Icon: RotateCcw, color: 'text-pink-400' },
};

const THEME_ACCENT: Record<MemoryCardTheme, string> = {
  symbols: 'border-indigo-500/40 bg-indigo-950/70',
  geometric: 'border-cyan-500/40 bg-cyan-950/70',
  space: 'border-violet-500/40 bg-violet-950/70',
  nature: 'border-emerald-500/40 bg-emerald-950/70',
};

export default function MemoryMatchGame({
  seed,
  difficulty,
  configSnapshot,
  paused,
  muted,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const config = useMemo(
    () => sanitizeMemoryMatchConfig(configSnapshot, difficulty),
    [configSnapshot, difficulty],
  );
  const deck = useMemo(
    () => createMemoryMatchDeck(seed, config.pairCount),
    [seed, config.pairCount],
  );

  const [matchedIndices, setMatchedIndices] = useState<number[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [turns, setTurns] = useState<Array<[number, number]>>([]);
  const [score, setScore] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [previewActive, setPreviewActive] = useState(config.previewDurationMs > 0);
  const [lockedInput, setLockedInput] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const resetLocal = useCallback(() => {
    setMatchedIndices([]);
    setSelectedIndices([]);
    setTurns([]);
    setScore(0);
    setElapsedSeconds(0);
    setPreviewActive(config.previewDurationMs > 0);
    setLockedInput(false);
    setSubmitted(false);
  }, [config.previewDurationMs]);

  useEffect(() => {
    resetLocal();
  }, [seed, resetLocal]);

  useEffect(() => {
    onScoreChange(score);
  }, [score, onScoreChange]);

  useEffect(() => {
    if (!previewActive || config.previewDurationMs <= 0) return;
    const t = window.setTimeout(() => setPreviewActive(false), config.previewDurationMs);
    return () => window.clearTimeout(t);
  }, [previewActive, config.previewDurationMs]);

  useEffect(() => {
    if (paused || previewActive || submitted) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= config.timeLimitSeconds && !submitted) {
          setSubmitted(true);
          onComplete({
            turns,
            reportedScore: score,
            elapsedSeconds: next,
          });
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, previewActive, submitted, config.timeLimitSeconds, onComplete, turns, score]);

  const handleCardClick = (index: number) => {
    if (
      paused ||
      previewActive ||
      lockedInput ||
      submitted ||
      matchedIndices.includes(index) ||
      selectedIndices.includes(index)
    ) {
      return;
    }

    gameSounds.click(muted);
    if (selectedIndices.length === 0) {
      setSelectedIndices([index]);
      return;
    }

    const firstIdx = selectedIndices[0]!;
    const nextPair: [number, number] = [firstIdx, index];
    const nextTurns = [...turns, nextPair];
    setTurns(nextTurns);
    setSelectedIndices([firstIdx, index]);

    if (deck[firstIdx]!.pairKey === deck[index]!.pairKey) {
      const nextMatched = [...matchedIndices, firstIdx, index];
      const nextScore = score + 100;
      setMatchedIndices(nextMatched);
      setScore(nextScore);
      setSelectedIndices([]);
      if (nextMatched.length === deck.length) {
        gameSounds.win(muted);
        setSubmitted(true);
        onComplete({
          turns: nextTurns,
          reportedScore: nextScore,
          elapsedSeconds,
        });
      } else {
        gameSounds.match(muted);
      }
    } else {
      setLockedInput(true);
      window.setTimeout(() => {
        setSelectedIndices([]);
        setLockedInput(false);
      }, 650);
    }
  };

  const timeRemaining = Math.max(0, config.timeLimitSeconds - elapsedSeconds);
  const colsClass =
    config.pairCount <= 4
      ? 'grid-cols-4'
      : config.pairCount <= 8
        ? 'grid-cols-4'
        : 'grid-cols-4 sm:grid-cols-6';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Pairs:{' '}
            <strong className="font-mono text-[var(--text-primary)]">
              {matchedIndices.length / 2} / {config.pairCount}
            </strong>
          </span>
          <span>
            Turns: <strong className="font-mono text-[var(--text-primary)]">{turns.length}</strong>
          </span>
          <span>
            Time Left:{' '}
            <strong className={cn('font-mono', timeRemaining <= 20 ? 'text-[var(--status-danger)]' : 'text-[var(--text-primary)]')}>
              {Math.floor(timeRemaining / 60)}:{String(timeRemaining % 60).padStart(2, '0')}
            </strong>
          </span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={resetLocal} disabled={submitted}>
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </Button>
      </div>

      {previewActive && (
        <div className="rounded-[var(--radius-md)] border border-[var(--player-border-glow)] bg-[var(--player-surface-hero)] px-3 py-1.5 text-center text-xs font-medium text-[var(--text-primary)]">
          Memorize the card layout...
        </div>
      )}

      <div className={cn('mx-auto grid max-w-xl gap-2.5', colsClass)}>
        {deck.map((card) => {
          const isMatched = matchedIndices.includes(card.index);
          const isFlipped = previewActive || isMatched || selectedIndices.includes(card.index);
          const visual = TOKEN_VISUALS[card.pairKey] ?? TOKEN_VISUALS.alpha!;
          const Icon = visual.Icon;
          return (
            <button
              key={card.index}
              type="button"
              disabled={paused || submitted || isMatched}
              aria-label={isFlipped ? visual.label : `Hidden card ${card.index + 1}`}
              aria-pressed={isFlipped}
              onClick={() => handleCardClick(card.index)}
              className={cn(
                'flex aspect-square flex-col items-center justify-center rounded-[var(--radius-md)] border text-xs font-medium transition-all',
                isFlipped
                  ? 'border-[var(--player-accent-electric)] bg-[var(--bg-elevated)]'
                  : THEME_ACCENT[config.cardTheme],
                isMatched && 'opacity-70 ring-1 ring-[var(--status-success)]',
              )}
            >
              {isFlipped ? (
                <>
                  <Icon className={cn('h-6 w-6 sm:h-7 sm:w-7', visual.color)} />
                  <span className="mt-1 text-[10px] text-[var(--text-secondary)]">
                    {visual.label}
                  </span>
                </>
              ) : (
                <span className="font-mono text-base font-bold text-white/60">?</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
