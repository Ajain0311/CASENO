import { playRecipe, playSound } from '../audio/SoundLibrary';
import { fitBuffer } from '../kit/stage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  resolveDefaultTargetScore,
  sanitizeTickConfig,
  TICK_STEP_MS,
  type TickConfigBase,
  type TickInput,
  type TickSim,
} from '@caseno/shared/gaming';
import { AlertTriangle, RotateCcw, Timer } from 'lucide-react';
import { ambientManager } from '../audio/AmbientManager';
import { playGameSound } from '../audio/GameSoundBank';
import { useGameAudio } from '../audio/useGameAudio';
import {
  AdaptiveQualityMonitor,
  resolveEffectiveDpr,
  resolveEffectiveTargetFps,
} from '../graphics/AdaptiveQuality';
import { getGraphicsPreferences } from '../graphics/GraphicsPreferences';
import { hapticEngine } from '../haptics/HapticEngine';
import type { GameEngineProps } from '../core/types';
import type { TickClientGame, TickEmit, TickHudChip, TickInputTuple, TickPointer } from './client-types';
import { FxLayer, playSfx, type FxApi } from './fx';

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

interface HudState {
  score: number;
  timeLeft: number;
  chips: TickHudChip[];
}

const DRAW_ERROR_THRESHOLD = 3;
const TIMES_UP_TRANSITION_MS = 850;
const perGameDrawErrors = new Map<string, number>();

const toList = (e: TickEmit): TickInputTuple[] => {
  if (!e) return [];
  return Array.isArray(e[0]) ? (e as TickInputTuple[]) : [e as TickInputTuple];
};

/**
 * Generic host for every tick-framework game: owns the canvas, the fixed 20ms step loop, the
 * input log, pause/finish handling, HUD and cosmetic effects. The game module only renders and
 * maps pointer/keyboard events to integer inputs; the shared simulation decides everything.
 */
export function TickCanvasGame<C extends TickConfigBase, S extends TickSim, U>(
  props: GameEngineProps & { game: TickClientGame<C, S, U> },
) {
  const [defaultMotionPreference] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const {
    game,
    seed,
    configSnapshot,
    paused,
    muted,
    fullscreen = false,
    reducedMotion = defaultMotionPreference,
    finishSignal = 0,
    onScoreChange,
    onComplete,
  } = props;
  const { meta } = game.def;
  const W = meta.width;
  const H = meta.height;

  const snapshotKey = useMemo(() => stableStringify(configSnapshot), [configSnapshot]);
  const config = useMemo(
    () => sanitizeTickConfig<C>(meta, JSON.parse(snapshotKey) as Record<string, unknown>),
    [snapshotKey, meta],
  );
  const target = props.targetScore ?? resolveDefaultTargetScore(config);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  const onScoreRef = useRef(onScoreChange);
  const onCompleteRef = useRef(onComplete);
  pausedRef.current = paused;
  mutedRef.current = muted;
  onScoreRef.current = onScoreChange;
  onCompleteRef.current = onComplete;
  const finishRef = useRef<(() => void) | null>(null);

  useGameAudio(meta.id, {
    paused,
    muted,
    musicAllowed: config.soundEffectsEnabled,
  });

  const [hud, setHud] = useState<HudState>({ score: 0, timeLeft: config.sessionDurationSeconds, chips: [] });
  const [drawProblem, setDrawProblem] = useState(false);
  const [timesUpVisible, setTimesUpVisible] = useState(false);
  const drawProblemRef = useRef(false);
  drawProblemRef.current = drawProblem;

  const handleRetryDraw = useCallback(() => {
    perGameDrawErrors.set(meta.id, 0);
    drawProblemRef.current = false;
    setDrawProblem(false);
  }, [meta.id]);

  useEffect(() => {
    perGameDrawErrors.set(meta.id, 0);
    setDrawProblem(false);
    setTimesUpVisible(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const sim = game.def.create(seed, config);
    const ui = (game.initUi ? game.initUi(sim, config) : ({} as U)) as U;
    const inputs: TickInput[] = [];
    const keys = new Set<string>();
    const fxLayer = new FxLayer(reducedMotion);
    const volume = () => (config.soundEffectsEnabled && !mutedRef.current ? config.masterVolume : 0);
    const api: FxApi = {
      sfx: (name) => playSfx(name, volume()),
      gameSfx: (eventId, opts) => {
        const v = volume();
        if (v > 0) playGameSound(meta.id, eventId, { ...opts, volumeScale: (opts?.volumeScale ?? 1) * v });
      },
      ambient: (params) => {
        if (volume() > 0) ambientManager.updateParams(params);
      },
      burst: (x, y, color, count, speed) => fxLayer.burst(x, y, color, count, speed),
      ring: (x, y, color, maxR) => fxLayer.ring(x, y, color, maxR),
      pop: (x, y, text, color, size) => fxLayer.pop(x, y, text, color, size),
      shake: (n) => fxLayer.shake(n),
    };
    let done = false;
    let acc = 0;
    let last = performance.now();
    let hudTimer = 0;
    let lastScore = -1;
    let lastWarnSecond = -1;
    let finishTimer: number | null = null;
    const publishScore = () => {
      if (lastScore === sim.score) return;
      if (game.cue && sim.score > Math.max(0,lastScore)) playRecipe(meta.id,game.cue,volume());
      lastScore = sim.score;
      onScoreRef.current?.(sim.score);
    };
    let raf = 0;
    const { aMax, xMax, yMax } = meta.inputBounds;

    const clampInt = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));

    const submitCompletion = () => {
      onCompleteRef.current({
        reportedScore: sim.score,
        durationSeconds: Math.round(sim.elapsedMs / 1000),
        elapsedMs: sim.elapsedMs,
        inputs,
        clientOutcome: sim.score >= target ? 'WIN' : 'LOSS',
      });
    };

    const finish = (immediate = false) => {
      if (done) return;
      done = true;
      emitHud();
      const expiredByClock = (sim as { timeUp?: boolean }).timeUp === true || sim.elapsedMs >= config.sessionDurationSeconds * 1000;
      if (!immediate && expiredByClock) {
        setTimesUpVisible(true);
        if (volume() > 0) {
          playSound('ui.countdown');
        }
        finishTimer = window.setTimeout(() => {
          finishTimer = null;
          submitCompletion();
        }, TIMES_UP_TRANSITION_MS);
        return;
      }
      submitCompletion();
    };
    finishRef.current = () => finish(true);

    const drainFx = () => {
      if (sim.fx.length === 0) return;
      const list = sim.fx.splice(0, sim.fx.length);
      for (const f of list) {
        if (f.kind === "stage") api.pop(W/2,H*.38,"Next stage · score saved","#b0ffdd",17);
        if (f.kind === 'hit') hapticEngine.trigger('game.ballImpact');
        else if (f.kind === 'miss' || f.kind === 'bad') hapticEngine.trigger('game.collision');
        else if (f.kind === 'milestone' || f.kind === 'clear') hapticEngine.trigger('game.levelComplete');
        else if (f.kind === 'score' || f.kind === 'good') hapticEngine.trigger('game.pickup');
      }
      if (game.onFx) for (const f of list) game.onFx(f, api, sim, ui);
    };

    /** Apply + log inputs exactly as the server replay will: at the current sim time, before the next step. */
    const recentInputs: number[] = [];
    const inputLimit = Math.min(meta.maxInputsPerSecond ?? 12, 11);
    const apply = (e: TickEmit) => {
      if (done || pausedRef.current) return;
      for (const t of toList(e)) {
        if (done || sim.over) break;
        while (recentInputs.length && recentInputs[0]! <= sim.elapsedMs - 1000) recentInputs.shift();
        if (recentInputs.length >= inputLimit) break;
        recentInputs.push(sim.elapsedMs);
        const a = clampInt(t[0], aMax);
        const x = t[1] === undefined ? undefined : clampInt(t[1], xMax);
        const y = t[2] === undefined ? undefined : clampInt(t[2], yMax);
        sim.input(a, x ?? 0, y ?? 0);
        const rec: TickInput = { tMs: sim.elapsedMs, a };
        if (x !== undefined) rec.x = x;
        if (y !== undefined) rec.y = y;
        inputs.push(rec);
      }
      drainFx();
      publishScore();
      if (sim.over) finish();
    };

    function emitHud() {
      const timeLeft = Math.max(0, Math.ceil(config.sessionDurationSeconds - sim.elapsedMs / 1000));
      if (!done && !pausedRef.current && timeLeft >= 1 && timeLeft <= 5 && timeLeft !== lastWarnSecond) {
        lastWarnSecond = timeLeft;
        if (volume() > 0) {
          playSound('game.timerWarn');
        }
      }
      setHud({
        score: sim.score,
        timeLeft,
        chips: game.hud ? game.hud(sim, config) : [],
      });
    }

    const toLogical = (e: PointerEvent): TickPointer | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
        id: e.pointerId,
      };
    };
    let activePointerId: number | null = null;
    const clearActiveInputs = () => {
      keys.clear();
      hapticEngine.stopAll();
      if (activePointerId !== null) {
        try {
          if (canvas.hasPointerCapture?.(activePointerId)) {
            canvas.releasePointerCapture(activePointerId);
          }
        } catch {
          // Ignore if already released
        }
        activePointerId = null;
        game.pointerCancel?.(sim, ui);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (pausedRef.current || done) return;
      const p = toLogical(e);
      if (!p) return;
      if (activePointerId !== null && activePointerId !== e.pointerId) return;
      activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic/unsupported pointers
      }
      e.preventDefault();
      if (game.pointerDown) apply(game.pointerDown(sim, p, ui));
    };
    const onMove = (e: PointerEvent) => {
      if (pausedRef.current || done) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      const p = toLogical(e);
      if (p && game.pointerMove) apply(game.pointerMove(sim, p, ui));
    };
    const onUp = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      try {
        if (canvas.hasPointerCapture?.(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      const p = toLogical(e);
      if (p && game.pointerUp) apply(game.pointerUp(sim, p, ui));
    };
    const onCancel = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      clearActiveInputs();
    };
    const onContextMenu = (e: Event) => {
      e.preventDefault();
    };
    const capture = new Set(game.captureKeys ?? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ']);
    const kd = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (capture.has(e.key)) e.preventDefault();
      if (keys.has(e.key)) return;
      keys.add(e.key);
      if (game.keyDown) apply(game.keyDown(sim, e.key, ui));
    };
    const ku = (e: KeyboardEvent) => {
      keys.delete(e.key);
      if (game.keyUp) apply(game.keyUp(sim, e.key, ui));
    };
    const blur = () => clearActiveInputs();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') clearActiveInputs();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('lostpointercapture', onCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', onVisibility);

    const stepOnce = () => {
      if (game.tick) apply(game.tick(sim, ui, keys));
      if (done) return;
      sim.step(TICK_STEP_MS);
      drainFx();
      publishScore();
      if (sim.over) finish();
    };

    const qualityMonitor = new AdaptiveQualityMonitor();
    let renderAcc = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const delta = Math.min(100, now - last);
      last = now;
      const gfxPrefs = getGraphicsPreferences();
      const tier = qualityMonitor.recordFrame(delta, gfxPrefs);
      const targetFps = resolveEffectiveTargetFps(gfxPrefs);

      if (!pausedRef.current && !done) {
        acc += delta;
        while (acc >= TICK_STEP_MS && !done) {
          acc -= TICK_STEP_MS;
          stepOnce();
        }
        hudTimer += delta;
        if (hudTimer >= 120) {
          hudTimer = 0;
          emitHud();
          if (game.audioParams && volume() > 0) {
            ambientManager.updateParams(game.audioParams(sim, config));
          }
        }
      }

      if (typeof document !== 'undefined' && document.hidden) return;
      renderAcc += delta;
      if (targetFps === 30 && renderAcc < 32) return;
      renderAcc = 0;

      const activeDpr = resolveEffectiveDpr(tier);
      fitBuffer(canvas,W,H,activeDpr);
      fxLayer.update(delta / 1000);
      g.setTransform(activeDpr, 0, 0, activeDpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (fxLayer.shakeAmt > 0 && tier !== 'low') {
        g.translate((Math.random() - 0.5) * fxLayer.shakeAmt, (Math.random() - 0.5) * fxLayer.shakeAmt);
      }
      if (!drawProblemRef.current) {
        try {
          game.draw(g, sim, ui, now, config, reducedMotion, tier === 'low');
          if ((perGameDrawErrors.get(meta.id) ?? 0) > 0) {
            perGameDrawErrors.set(meta.id, 0);
          }
          if (tier !== 'low') fxLayer.draw(g);
        } catch {
          const nextErrors = (perGameDrawErrors.get(meta.id) ?? 0) + 1;
          perGameDrawErrors.set(meta.id, nextErrors);
          if (nextErrors >= DRAW_ERROR_THRESHOLD) {
            drawProblemRef.current = true;
            setDrawProblem(true);
          }
        }
      }
    };
    raf = requestAnimationFrame(frame);
    emitHud();

    return () => {
      cancelAnimationFrame(raf);
      if (finishTimer !== null) {
        window.clearTimeout(finishTimer);
      }
      clearActiveInputs();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('lostpointercapture', onCancel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', onVisibility);
      finishRef.current = null;
    };
  }, [config, seed, game, target, reducedMotion, W, H, meta]);

  const lastFinish = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== lastFinish.current) {
      lastFinish.current = finishSignal;
      finishRef.current?.();
    }
  }, [finishSignal]);

  const mins = Math.floor(hud.timeLeft / 60);
  const secs = String(hud.timeLeft % 60).padStart(2, '0');
  const lastFiveSeconds = hud.timeLeft > 0 && hud.timeLeft <= 5 && !paused && !timesUpVisible;
  const pct = Math.min(100, Math.round((hud.score / Math.max(1, target)) * 100));
  const reached = hud.score >= target;
  const ratio = W / H;
  const toneClass = (t?: TickHudChip['tone']) =>
    t === 'good' ? 'text-[var(--status-success)]' : t === 'bad' ? 'text-[var(--status-danger-fg)]' : t === 'accent' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]';

  return (
    <div className={fullscreen ? 'flex min-h-0 flex-1 flex-col gap-1.5' : 'flex flex-col gap-2'}>
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1"
        style={fullscreen ? { background: 'color-mix(in srgb, var(--surface-elevated) 90%, transparent)' } : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs font-semibold text-[var(--text-primary)]">
          <span className="font-mono" aria-live="polite">
            {hud.score.toLocaleString()} <span className="text-[var(--text-muted)]">/ {target.toLocaleString()}</span>
            {reached ? <span className="ml-2 text-[var(--status-success)]">GOAL!</span> : null}
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono">
            {hud.chips.map((c) => (
              <span key={c.label} className="flex items-center gap-1">
                <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">{c.label}</span>
                <span className={toneClass(c.tone)}>{c.value}</span>
              </span>
            ))}
            <span
              data-testid="tick-hud-timer"
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 ${
                lastFiveSeconds
                  ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60 motion-safe:animate-pulse'
                  : ''
              }`}
            >
              <Timer className="h-3 w-3" aria-hidden /> {mins}:{secs}
            </span>
          </span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-base)]">
          <div
            className={`h-full transition-[width] duration-150 ${reached ? 'bg-[var(--status-success)]' : 'bg-[var(--accent-primary)]'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <div
        className={`relative flex items-center justify-center overflow-hidden ${fullscreen ? 'min-h-0 flex-1' : 'rounded-xl border border-[var(--border-strong)]'}`}
        style={{ background: fullscreen && game.environment
          ? `linear-gradient(#05091880,#050918b8),url("${game.environment}") center / cover no-repeat`
          : game.backdrop ?? '#05070d', ...(fullscreen ? { containerType: 'size' } : {}) }}
      >
        <canvas
          ref={canvasRef}
          aria-label={`${meta.name} game canvas`}
          role="img"
          className="relative touch-none select-none"
          style={
            fullscreen
              ? { width: `min(100cqw, calc(100cqh * ${ratio}))`, height: `min(100cqh, calc(100cqw / ${ratio}))` }
              : { width: `min(100%, ${Math.round(ratio >= 1 ? 720 : 440)}px)`, aspectRatio: `${W} / ${H}`, height: 'auto' }
          }
        />
        {lastFiveSeconds ? (
          <div
            aria-live="polite"
            data-testid="last-5-seconds-warning"
            className="pointer-events-none absolute inset-0 border-4 border-rose-500/55 motion-safe:animate-pulse"
          >
            <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-rose-400/60 bg-rose-950/85 px-3 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-rose-200 shadow-lg">
              {hud.timeLeft}s left
            </span>
          </div>
        ) : null}
        {timesUpVisible ? (
          <div
            role="status"
            aria-live="assertive"
            data-testid="times-up-overlay"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070d]/80 backdrop-blur-sm"
          >
            <div className="rounded-2xl border border-amber-400/40 bg-slate-900/95 px-7 py-5 text-center text-white shadow-2xl">
              <p className="text-2xl font-extrabold tracking-tight text-amber-300">Time&apos;s up!</p>
              <p className="mt-1 font-mono text-sm text-white/85">
                Score: {hud.score.toLocaleString()}
              </p>
            </div>
          </div>
        ) : null}
        {drawProblem ? (
          <div
            role="alert"
            data-testid="game-draw-problem-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070d]/90 px-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-xs rounded-2xl border border-rose-500/35 bg-slate-900/95 p-5 text-center text-white shadow-2xl">
              <AlertTriangle className="mx-auto mb-2 h-7 w-7 text-amber-400" aria-hidden />
              <p className="text-base font-bold">Game problem</p>
              <p className="mt-1 text-xs text-slate-300">
                The display hit an error. Your round is still active.
              </p>
              <button
                type="button"
                onClick={handleRetryDraw}
                data-testid="game-draw-retry-btn"
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#80ffe1] to-[#61dcff] px-4 py-2 text-xs font-extrabold text-[#041621] transition hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Retry
              </button>
            </div>
          </div>
        ) : null}
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[#05070d]">
            <div className="rounded-xl border border-white/15 bg-slate-900/90 px-6 py-4 text-center text-white">
              <p className="text-lg font-bold">Paused</p>
              <p className="mt-1 text-xs text-slate-300">The board is hidden while paused. Press Resume to continue.</p>
            </div>
          </div>
        ) : null}
      </div>
      {!fullscreen && <p className="text-center text-[11px] text-[var(--text-muted)]">{meta.controls}</p>}
    </div>
  );
}

export default TickCanvasGame;
