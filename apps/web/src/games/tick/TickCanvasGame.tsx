import { StageSurface } from '../kit/StageSurface';
import { fitBuffer, spill } from '../kit/stage';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  resolveDefaultTargetScore,
  sanitizeTickConfig,
  TICK_STEP_MS,
  type TickConfigBase,
  type TickInput,
  type TickSim,
} from '@caseno/shared/gaming';
import { Timer } from 'lucide-react';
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

  const localSurface = useRef<HTMLCanvasElement>(null);
  const outerSurface = useContext(StageSurface);
  const ambientRef = outerSurface ?? localSurface;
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    let lastSpill = -Infinity;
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
    let raf = 0;
    const { aMax, xMax, yMax } = meta.inputBounds;

    const clampInt = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));

    const finish = () => {
      if (done) return;
      done = true;
      emitHud();
      onCompleteRef.current({
        reportedScore: sim.score,
        durationSeconds: Math.round(sim.elapsedMs / 1000),
        elapsedMs: sim.elapsedMs,
        inputs,
        clientOutcome: sim.score >= target ? 'WIN' : 'LOSS',
      });
    };
    finishRef.current = finish;

    const drainFx = () => {
      if (sim.fx.length === 0) return;
      const list = sim.fx.splice(0, sim.fx.length);
      for (const f of list) {
        if (f.kind === 'hit') hapticEngine.trigger('game.ballImpact');
        else if (f.kind === 'miss' || f.kind === 'bad') hapticEngine.trigger('game.collision');
        else if (f.kind === 'milestone' || f.kind === 'clear') hapticEngine.trigger('game.levelComplete');
        else if (f.kind === 'score' || f.kind === 'good') hapticEngine.trigger('game.pickup');
      }
      if (game.onFx) for (const f of list) game.onFx(f, api, sim, ui);
    };

    /** Apply + log inputs exactly as the server replay will: at the current sim time, before the next step. */
    const apply = (e: TickEmit) => {
      if (done || pausedRef.current) return;
      for (const t of toList(e)) {
        if (done || sim.over) break;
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
      if (sim.score !== lastScore) {
        lastScore = sim.score;
        onScoreRef.current?.(sim.score);
      }
      if (sim.over) finish();
    };

    function emitHud() {
      setHud({
        score: sim.score,
        timeLeft: Math.max(0, Math.ceil(config.sessionDurationSeconds - sim.elapsedMs / 1000)),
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
      if (sim.score !== lastScore) {
        lastScore = sim.score;
        onScoreRef.current?.(sim.score);
      }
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
      game.draw(g, sim, ui, now, config, reducedMotion);
      if (tier !== 'low') fxLayer.draw(g);
      if (now - lastSpill > (tier === 'low' || reducedMotion ? 1000 : 100)) {
        spill(ambientRef.current,canvas);
        lastSpill = now;
      }
    };
    raf = requestAnimationFrame(frame);
    emitHud();

    return () => {
      cancelAnimationFrame(raf);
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
  }, [config, seed, game, target, reducedMotion, W, H, meta, ambientRef]);

  const lastFinish = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== lastFinish.current) {
      lastFinish.current = finishSignal;
      finishRef.current?.();
    }
  }, [finishSignal]);

  const mins = Math.floor(hud.timeLeft / 60);
  const secs = String(hud.timeLeft % 60).padStart(2, '0');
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
            <span className="flex items-center gap-1">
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
        style={{ background: outerSurface ? 'transparent' : game.backdrop ?? '#05070d', ...(fullscreen ? { containerType: 'size' } : {}) }}
      >
        {fullscreen && !outerSurface && <canvas ref={localSurface} width={48} height={48} aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full scale-125 opacity-70 blur-2xl" />}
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
