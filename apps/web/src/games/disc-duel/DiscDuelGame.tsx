import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AI_DISC,
  DiscDuelGame as DiscEngine,
  PLAYER_DISC,
  discScore,
  resolveDefaultTargetScore,
  sanitizeDiscDuelConfig,
  type DiscDuelMoveInput,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';

const AI_STEP_MS = 520;
const MIN_MOVE_GAP_MS = 130;

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

let audioCtx: AudioContext | null = null;
function blip(enabled: boolean, muted: boolean, volume: number, freq: number): void {
  if (!enabled || muted || volume <= 0 || typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx = audioCtx ?? new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.06 * volume, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + 0.12);
  } catch {
    // audio blocked before a gesture
  }
}

export default function DiscDuelGameView({
  seed,
  difficulty,
  configSnapshot,
  targetScore,
  paused,
  muted,
  fullscreen = false,
  finishSignal = 0,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const snapshotKey = useMemo(() => stableStringify(configSnapshot), [configSnapshot]);
  const config = useMemo(
    () => sanitizeDiscDuelConfig(JSON.parse(snapshotKey) as Record<string, unknown>, difficulty),
    [snapshotKey, difficulty],
  );
  const target = targetScore ?? resolveDefaultTargetScore(config);

  const engineRef = useRef<DiscEngine | null>(null);
  const movesRef = useRef<DiscDuelMoveInput[]>([]);
  const clockRef = useRef(0);
  const doneRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const onCompleteRef = useRef(onComplete);
  const onScoreRef = useRef(onScoreChange);
  onCompleteRef.current = onComplete;
  onScoreRef.current = onScoreChange;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const [board, setBoard] = useState<number[]>(() => Array.from(new DiscEngine(seed, config.aiDepth).board));
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [lastCell, setLastCell] = useState<number | null>(null);
  const [placedCell, setPlacedCell] = useState<number | null>(null);
  const [flipDelays, setFlipDelays] = useState<Record<number, number>>({});
  const [legal, setLegal] = useState<number[]>([]);
  const [note, setNote] = useState('Your move');
  const [timeLeft, setTimeLeft] = useState(config.sessionDurationSeconds);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    const eng = engineRef.current;
    const score = eng ? eng.finalScore() : 0;
    onCompleteRef.current({
      reportedScore: score,
      durationSeconds: Math.max(1, Math.round(clockRef.current / 1000)),
      moves: movesRef.current,
      clientOutcome: eng?.over && score >= target ? 'WIN' : 'LOSS',
    });
  }, [target]);

  // (Re)create the engine for each session.
  useEffect(() => {
    const eng = new DiscEngine(seed, config.aiDepth);
    engineRef.current = eng;
    movesRef.current = [];
    clockRef.current = 0;
    doneRef.current = false;
    setBoard(Array.from(eng.board));
    setLegal(eng.playerLegalMoves());
    setOver(false);
    setBusy(false);
    setLastCell(null);
    setPlacedCell(null);
    setFlipDelays({});
    setNote('Your move');
    setTimeLeft(config.sessionDurationSeconds);
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, [seed, config]);

  // Game clock (excludes paused time) + timeout.
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (pausedRef.current || doneRef.current) return;
      clockRef.current += delta;
      const left = Math.max(0, Math.ceil(config.sessionDurationSeconds - clockRef.current / 1000));
      setTimeLeft(left);
      if (left <= 0) {
        setNote('Time is up');
        finish();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [config.sessionDurationSeconds, finish]);

  const lastFinish = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== lastFinish.current) {
      lastFinish.current = finishSignal;
      finish();
    }
  }, [finishSignal, finish]);

  const counts = useMemo(() => {
    let p = 0;
    let a = 0;
    for (const v of board) {
      if (v === PLAYER_DISC) p += 1;
      else if (v === AI_DISC) a += 1;
    }
    return { p, a };
  }, [board]);
  const liveScore = discScore(counts.p, counts.a);

  useEffect(() => {
    onScoreRef.current?.(over ? liveScore : 0);
  }, [over, liveScore]);

  const play = (cell: number) => {
    const eng = engineRef.current;
    if (!eng || busy || over || paused || doneRef.current) return;
    const prev = movesRef.current[movesRef.current.length - 1];
    const tMs = Math.max(Math.round(clockRef.current), (prev?.tMs ?? -MIN_MOVE_GAP_MS) + MIN_MOVE_GAP_MS);
    const res = eng.playerMove(cell);
    if (!res.ok) return;
    movesRef.current.push({ tMs, cell });
    blip(config.soundEffectsEnabled, muted, config.masterVolume, 520);

    const computeWave = (origin: number, flips: number[]): Record<number, number> => {
      const or = Math.floor(origin / 8);
      const oc = origin % 8;
      const out: Record<number, number> = {};
      for (const f of flips) {
        const dist = Math.max(Math.abs(Math.floor(f / 8) - or), Math.abs((f % 8) - oc));
        out[f] = Math.min(320, dist * 55);
      }
      return out;
    };

    const display = board.slice();
    display[cell] = PLAYER_DISC;
    for (const f of res.flips) display[f] = PLAYER_DISC;
    setBoard(display.slice());
    setLastCell(cell);
    setPlacedCell(cell);
    setFlipDelays(computeWave(cell, res.flips));
    setLegal([]);
    setBusy(true);
    setNote('Opponent is thinking...');

    let delay = AI_STEP_MS;
    res.aiMoves.forEach((m, i) => {
      timersRef.current.push(
        window.setTimeout(() => {
          display[m.cell] = AI_DISC;
          for (const f of m.flips) display[f] = AI_DISC;
          setBoard(display.slice());
          setLastCell(m.cell);
          setPlacedCell(m.cell);
          setFlipDelays(computeWave(m.cell, m.flips));
          blip(config.soundEffectsEnabled, muted, config.masterVolume, 330);
          if (i < res.aiMoves.length - 1) setNote('Opponent moves again...');
        }, delay),
      );
      delay += AI_STEP_MS;
    });
    timersRef.current.push(
      window.setTimeout(() => {
        setBoard(Array.from(eng.board));
        setBusy(false);
        if (eng.over) {
          setOver(true);
          setLegal([]);
          const c = eng.counts();
          setNote(c.player > c.ai ? 'You won the board!' : c.player === c.ai ? 'Board tied' : 'Opponent took the board');
          finish();
        } else {
          setLegal(eng.playerLegalMoves());
          setNote(res.passes.includes('player') ? 'You had no move - opponent played again' : res.passes.includes('ai') ? 'Opponent passed - your move' : 'Your move');
        }
      }, Math.max(delay, AI_STEP_MS)),
    );
  };

  const mins = Math.floor(timeLeft / 60);
  const secs = String(timeLeft % 60).padStart(2, '0');
  const projectedPct = Math.min(100, Math.round((liveScore / Math.max(1, target)) * 100));
  const reached = liveScore >= target;
  const legalSet = useMemo(() => new Set(legal), [legal]);
  const chip = 'rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1';

  return (
    <div className={fullscreen ? 'flex min-h-0 flex-1 flex-col gap-1.5' : 'flex flex-col gap-2'}>
      <style>{`
        @keyframes disc-flip {
          0% { transform: perspective(420px) rotateY(180deg) scale(0.92); }
          50% { transform: perspective(420px) rotateY(90deg) scale(1.1); }
          100% { transform: perspective(420px) rotateY(0deg) scale(1); }
        }
        @keyframes disc-place {
          0% { transform: scale(1.22); opacity: 0.7; }
          65% { transform: scale(0.95); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .disc-anim-flip, .disc-anim-place { animation: none !important; }
        }
      `}</style>
      <div className={chip}>
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[var(--text-primary)]">
          <span className="flex items-center gap-3 font-mono">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full border border-slate-500 bg-gradient-to-br from-slate-600 to-slate-950 shadow-sm" />
              You <span className="text-[var(--accent-primary)] transition-all duration-300">{counts.p}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full border border-amber-200/60 bg-gradient-to-br from-white to-slate-300 shadow-sm" />
              House <span className="text-[var(--text-secondary)] transition-all duration-300">{counts.a}</span>
            </span>
          </span>
          <span className="font-mono">
            {mins}:{secs}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
          <span>
            If finished now: <strong className="font-mono text-[var(--text-primary)]">{liveScore.toLocaleString()}</strong> / {target.toLocaleString()}
            {reached ? <span className="ml-1 text-[var(--status-success)]">goal reached</span> : null}
          </span>
          <span>{note}</span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-base)]">
          <div
            className={`h-full transition-[width] duration-200 ${reached ? 'bg-[var(--status-success)]' : 'bg-[var(--accent-primary)]'}`}
            style={{ width: `${projectedPct}%` }}
          />
        </div>
      </div>

      <div
        className={`relative flex items-center justify-center ${fullscreen ? 'min-h-0 flex-1' : ''}`}
        style={fullscreen ? { containerType: 'size' } : undefined}
      >
        <div
          className="rounded-2xl bg-gradient-to-b from-[#553620] via-[#3a2212] to-[#231208] p-2.5 shadow-[0_14px_32px_rgba(0,0,0,0.65)] ring-1 ring-amber-400/35"
          style={
            fullscreen
              ? { width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)' }
              : { width: 'min(100%, 520px)', aspectRatio: '1 / 1' }
          }
        >
          <div
            role="grid"
            aria-label="Disc Duel board"
            className="grid h-full w-full grid-cols-8 gap-[3px] rounded-xl border border-emerald-950/90 bg-emerald-950 p-1.5 shadow-[inset_0_3px_10px_rgba(0,0,0,0.7)]"
          >
            {board.map((v, i) => {
              const isLegal = config.showLegalMoves && legalSet.has(i) && !busy && !over && !paused;
              const r = Math.floor(i / 8);
              const c = i % 8;
              const flipDelay = flipDelays[i];
              const isPlaced = placedCell === i;
              const label = `Row ${r + 1}, column ${c + 1}, ${v === PLAYER_DISC ? 'your disc' : v === AI_DISC ? 'house disc' : isLegal ? 'legal move' : 'empty'}`;
              return (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  aria-label={label}
                  disabled={!legalSet.has(i) || busy || over || paused}
                  onClick={() => play(i)}
                  className={`relative flex items-center justify-center rounded-[5px] bg-gradient-to-br from-emerald-700 to-emerald-800 shadow-[inset_0_1px_3px_rgba(0,0,0,0.42)] transition-colors enabled:hover:from-emerald-600 enabled:hover:to-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    lastCell === i ? 'ring-2 ring-amber-300/90' : ''
                  }`}
                >
                  {v !== 0 ? (
                    <span
                      key={`${i}-${v}`}
                      style={
                        flipDelay !== undefined
                          ? { animation: `disc-flip 340ms cubic-bezier(0.22,1,0.36,1) ${flipDelay}ms both` }
                          : isPlaced
                            ? { animation: 'disc-place 240ms cubic-bezier(0.22,1,0.36,1) both' }
                            : undefined
                      }
                      className={`relative block h-[80%] w-[80%] rounded-full shadow-[0_4px_7px_rgba(0,0,0,0.55)] ${
                        flipDelay !== undefined ? 'disc-anim-flip' : isPlaced ? 'disc-anim-place' : ''
                      } ${
                        v === PLAYER_DISC
                          ? 'border border-slate-600/80 bg-gradient-to-br from-slate-600 via-slate-800 to-slate-950'
                          : 'border border-amber-100/80 bg-gradient-to-br from-amber-50 via-slate-100 to-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none absolute inset-[12%] rounded-full border ${
                          v === PLAYER_DISC ? 'border-slate-500/35' : 'border-slate-400/35'
                        }`}
                      />
                      <span
                        className="pointer-events-none absolute left-[18%] top-[14%] h-[24%] w-[40%] -rotate-25 rounded-full bg-white/30 blur-[0.5px]"
                      />
                      {lastCell === i ? (
                        <span
                          className={`pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                            v === PLAYER_DISC ? 'bg-amber-300' : 'bg-emerald-700'
                          }`}
                        />
                      ) : null}
                    </span>
                  ) : isLegal ? (
                    <span className="block h-[24%] w-[24%] rounded-full bg-amber-300/80 ring-2 ring-amber-200/30 transition-transform group-hover:scale-110" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/80 backdrop-blur-sm">
            <div className="rounded-xl border border-white/15 bg-slate-900/90 px-6 py-4 text-center text-white">
              <p className="text-lg font-bold">Paused</p>
              <p className="mt-1 text-xs text-slate-300">Press Resume to continue.</p>
            </div>
          </div>
        ) : null}
      </div>
      {!fullscreen && (
        <p className="text-center text-[11px] text-[var(--text-muted)]">
          Tap a highlighted square to place a disc - finish the whole board to score; leaving early scores zero
        </p>
      )}
    </div>
  );
}
