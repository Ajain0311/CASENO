import { useEffect, useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, Send, Undo2 } from 'lucide-react';
import {
  applySolitaireMove,
  CARD_SUITS,
  createSolitaireInitialState,
  findSolitaireHint,
  formatCardRank,
  getCardColor,
  sanitizeSolitaireConfig,
  type CardSuit,
  type PlayingCard,
  type SolitaireMoveAction,
  type SolitaireState,
} from '@caseno/shared/gaming/solitaire';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GameEngineProps } from '../core/types';
import { gameSounds } from '../shared/sound';

type Selection =
  | { source: 'WASTE' }
  | { source: 'TABLEAU'; column: number; cardIndex: number }
  | null;

interface HistorySnapshot {
  state: SolitaireState;
  movesLogLength: number;
}

const SUIT_SYMBOL: Record<CardSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

function CardFace({
  card,
  selected = false,
  compact = false,
}: {
  card: PlayingCard;
  selected?: boolean;
  compact?: boolean;
}) {
  const isRed = getCardColor(card.suit) === 'red';
  return (
    <div
      className={cn(
        'flex select-none flex-col justify-between rounded-md border bg-white text-slate-900 shadow-sm transition-transform dark:bg-slate-100',
        compact ? 'h-16 w-12 p-1 text-xs sm:h-20 sm:w-14' : 'h-20 w-14 p-1.5 text-xs sm:h-24 sm:w-16',
        selected
          ? 'border-[var(--player-accent-electric)] ring-2 ring-[var(--player-accent-electric)] -translate-y-0.5'
          : 'border-slate-300',
      )}
    >
      <div className={cn('flex items-center justify-between font-bold leading-none', isRed ? 'text-rose-600' : 'text-slate-900')}>
        <span>{formatCardRank(card.rank)}</span>
        <span>{SUIT_SYMBOL[card.suit]}</span>
      </div>
      <div className={cn('text-center text-lg sm:text-xl leading-none', isRed ? 'text-rose-600' : 'text-slate-900')}>
        {SUIT_SYMBOL[card.suit]}
      </div>
      <div className={cn('flex rotate-180 items-center justify-between font-bold leading-none', isRed ? 'text-rose-600' : 'text-slate-900')}>
        <span>{formatCardRank(card.rank)}</span>
        <span>{SUIT_SYMBOL[card.suit]}</span>
      </div>
    </div>
  );
}

export default function SolitaireGame({
  seed,
  difficulty,
  configSnapshot,
  paused,
  muted,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const config = useMemo(
    () => sanitizeSolitaireConfig(configSnapshot, difficulty),
    [configSnapshot, difficulty],
  );

  const [state, setState] = useState<SolitaireState>(() => createSolitaireInitialState(seed));
  const [movesLog, setMovesLog] = useState<SolitaireMoveAction[]>([]);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [selection, setSelection] = useState<Selection>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintText, setHintText] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setState(createSolitaireInitialState(seed));
    setMovesLog([]);
    setUndoStack([]);
    setSelection(null);
    setElapsedSeconds(0);
    setHintText(null);
    setSubmitted(false);
  }, [seed]);

  useEffect(() => {
    onScoreChange(state.score);
  }, [state.score, onScoreChange]);

  useEffect(() => {
    if (paused || state.completed || submitted) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, state.completed, submitted]);

  const dispatchMove = (action: SolitaireMoveAction) => {
    if (paused || submitted) return;
    const res = applySolitaireMove(state, action, config);
    if (!res.ok) {
      setSelection(null);
      return;
    }

    if (config.undoEnabled) {
      setUndoStack((prev) => [...prev.slice(-24), { state, movesLogLength: movesLog.length }]);
    }
    const nextLog = [...movesLog, action];
    setMovesLog(nextLog);
    setState(res.state);
    setSelection(null);
    setHintText(null);

    if (res.state.completed) {
      gameSounds.win(muted);
      setSubmitted(true);
      onComplete({
        moves: nextLog,
        reportedScore: res.state.score,
        elapsedSeconds,
        finished: true,
      });
    } else if (
      action.type === 'WASTE_TO_FOUNDATION' ||
      action.type === 'TABLEAU_TO_FOUNDATION'
    ) {
      gameSounds.score(muted);
    } else {
      gameSounds.click(muted);
    }
  };

  const handleUndo = () => {
    if (!config.undoEnabled || undoStack.length === 0 || paused || submitted) return;
    const prev = undoStack[undoStack.length - 1]!;
    setUndoStack((u) => u.slice(0, -1));
    setState(prev.state);
    setMovesLog((log) => log.slice(0, prev.movesLogLength));
    setSelection(null);
    gameSounds.click(muted);
  };

  const handleRestartLocal = () => {
    setState(createSolitaireInitialState(seed));
    setMovesLog([]);
    setUndoStack([]);
    setSelection(null);
    setElapsedSeconds(0);
    setHintText(null);
    setSubmitted(false);
    gameSounds.click(muted);
  };

  const handleHint = () => {
    if (!config.hintEnabled) return;
    const hint = findSolitaireHint(state);
    if (!hint) {
      setHintText('No direct helpful move found. Try drawing from stock.');
      return;
    }
    if (hint.type === 'DRAW_STOCK') setHintText('Draw from the Stock pile.');
    else if (hint.type === 'WASTE_TO_FOUNDATION') setHintText(`Move waste card to ${hint.suit} foundation.`);
    else if (hint.type === 'TABLEAU_TO_FOUNDATION') setHintText(`Move column ${hint.column + 1} card to ${hint.suit} foundation.`);
    else if (hint.type === 'WASTE_TO_TABLEAU') setHintText(`Move waste card to column ${hint.column + 1}.`);
    else if (hint.type === 'TABLEAU_TO_TABLEAU') setHintText(`Move stack from column ${hint.fromColumn + 1} to column ${hint.toColumn + 1}.`);
  };

  const handleSubmitCurrent = () => {
    if (submitted) return;
    setSubmitted(true);
    onComplete({
      moves: movesLog,
      reportedScore: state.score,
      elapsedSeconds,
      finished: state.completed,
    });
  };

  const wasteTop = state.waste[state.waste.length - 1];

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Moves: <strong className="font-mono text-[var(--text-primary)]">{state.moves}</strong>
          </span>
          <span>
            Draw: <strong className="font-mono text-[var(--text-primary)]">{config.drawCount}</strong>
          </span>
          {config.showTimer && (
            <span>
              Time:{' '}
              <strong className="font-mono text-[var(--text-primary)]">
                {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
              </strong>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {config.hintEnabled && (
            <Button type="button" size="sm" variant="outline" onClick={handleHint} disabled={paused}>
              <Lightbulb className="h-3.5 w-3.5" />
              Hint
            </Button>
          )}
          {config.undoEnabled && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleUndo}
              disabled={undoStack.length === 0 || paused || submitted}
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={handleRestartLocal} disabled={submitted}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Deal
          </Button>
          <Button type="button" size="sm" variant="primary" onClick={handleSubmitCurrent} disabled={submitted || movesLog.length === 0}>
            <Send className="h-3.5 w-3.5" />
            Finish & Save
          </Button>
        </div>
      </div>

      {hintText && (
        <div className="rounded-[var(--radius-md)] border border-[var(--player-border-glow)] bg-[var(--player-surface-hero)] px-3 py-1.5 text-xs text-[var(--text-primary)]">
          Hint: {hintText}
        </div>
      )}

      {/* Top row: Stock, Waste & 4 Foundations */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] bg-emerald-950/35 p-3 sm:p-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatchMove({ type: 'DRAW_STOCK' })}
            disabled={paused || submitted}
            aria-label="Draw from stock pile"
            className="flex h-20 w-14 flex-col items-center justify-center rounded-md border-2 border-indigo-400/50 bg-indigo-950/90 text-xs font-semibold text-indigo-100 hover:border-indigo-300 sm:h-24 sm:w-16"
          >
            {state.stock.length > 0 ? (
              <>
                <span>STOCK</span>
                <span className="mt-1 font-mono text-[11px]">{state.stock.length}</span>
              </>
            ) : (
              <span>RECYCLE</span>
            )}
          </button>

          {wasteTop ? (
            <button
              type="button"
              onClick={() =>
                setSelection((sel) =>
                  sel?.source === 'WASTE' ? null : { source: 'WASTE' },
                )
              }
              onDoubleClick={() =>
                dispatchMove({ type: 'WASTE_TO_FOUNDATION', suit: wasteTop.suit })
              }
              disabled={paused || submitted}
              aria-label={`Waste top card ${formatCardRank(wasteTop.rank)} of ${wasteTop.suit}`}
              className="focus:outline-none"
            >
              <CardFace card={wasteTop} selected={selection?.source === 'WASTE'} />
            </button>
          ) : (
            <div className="flex h-20 w-14 items-center justify-center rounded-md border border-dashed border-slate-500/40 text-[10px] text-slate-400 sm:h-24 sm:w-16">
              Waste
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CARD_SUITS.map((suit) => {
            const pile = state.foundations[suit];
            const top = pile[pile.length - 1];
            return (
              <button
                key={suit}
                type="button"
                aria-label={`${suit} foundation pile`}
                disabled={paused || submitted}
                onClick={() => {
                  if (selection?.source === 'WASTE') {
                    dispatchMove({ type: 'WASTE_TO_FOUNDATION', suit });
                  } else if (selection?.source === 'TABLEAU') {
                    dispatchMove({
                      type: 'TABLEAU_TO_FOUNDATION',
                      column: selection.column,
                      suit,
                    });
                  }
                }}
                className="focus:outline-none"
              >
                {top ? (
                  <CardFace card={top} />
                ) : (
                  <div className="flex h-20 w-14 flex-col items-center justify-center rounded-md border border-dashed border-emerald-400/40 bg-emerald-950/30 text-lg text-emerald-300/70 sm:h-24 sm:w-16">
                    <span>{SUIT_SYMBOL[suit]}</span>
                    <span className="text-[10px]">A</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7 Tableau Columns */}
      <div className="grid grid-cols-7 gap-1.5 overflow-x-auto rounded-[var(--radius-md)] bg-emerald-950/25 p-2 sm:gap-2.5 sm:p-4">
        {state.tableau.map((pile, colIdx) => (
          <div key={colIdx} className="flex min-w-[48px] flex-col items-center">
            {pile.length === 0 ? (
              <button
                type="button"
                aria-label={`Empty tableau column ${colIdx + 1}`}
                disabled={paused || submitted}
                onClick={() => {
                  if (selection?.source === 'WASTE') {
                    dispatchMove({ type: 'WASTE_TO_TABLEAU', column: colIdx });
                  } else if (selection?.source === 'TABLEAU') {
                    dispatchMove({
                      type: 'TABLEAU_TO_TABLEAU',
                      fromColumn: selection.column,
                      cardIndex: selection.cardIndex,
                      toColumn: colIdx,
                    });
                  }
                }}
                className="flex h-16 w-12 items-center justify-center rounded-md border border-dashed border-slate-500/40 text-[10px] text-slate-400 hover:border-indigo-400 sm:h-20 sm:w-14"
              >
                K
              </button>
            ) : (
              <div className="flex flex-col">
                {pile.map((card, cardIdx) => {
                  const isSelected =
                    selection?.source === 'TABLEAU' &&
                    selection.column === colIdx &&
                    cardIdx >= selection.cardIndex;
                  return (
                    <div
                      key={card.id}
                      style={{ marginTop: cardIdx === 0 ? 0 : card.faceUp ? -46 : -54 }}
                    >
                      {card.faceUp ? (
                        <button
                          type="button"
                          disabled={paused || submitted}
                          aria-label={`${formatCardRank(card.rank)} of ${card.suit} in column ${colIdx + 1}`}
                          onDoubleClick={() => {
                            if (cardIdx === pile.length - 1) {
                              dispatchMove({
                                type: 'TABLEAU_TO_FOUNDATION',
                                column: colIdx,
                                suit: card.suit,
                              });
                            }
                          }}
                          onClick={() => {
                            if (selection?.source === 'WASTE') {
                              dispatchMove({ type: 'WASTE_TO_TABLEAU', column: colIdx });
                              return;
                            }
                            if (selection?.source === 'TABLEAU') {
                              if (selection.column === colIdx) {
                                setSelection(null);
                              } else {
                                dispatchMove({
                                  type: 'TABLEAU_TO_TABLEAU',
                                  fromColumn: selection.column,
                                  cardIndex: selection.cardIndex,
                                  toColumn: colIdx,
                                });
                              }
                              return;
                            }
                            setSelection({
                              source: 'TABLEAU',
                              column: colIdx,
                              cardIndex: cardIdx,
                            });
                          }}
                          className="block focus:outline-none"
                        >
                          <CardFace card={card} selected={isSelected} compact />
                        </button>
                      ) : (
                        <div className="h-16 w-12 rounded-md border border-indigo-400/40 bg-indigo-950/90 sm:h-20 sm:w-14" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
