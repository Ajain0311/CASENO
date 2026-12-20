import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  resolveDefaultTargetScore,
  sanitizeTickConfig,
  TICK_STEP_MS,
  type TickConfigBase,
  type TickFx,
  type TickGameDefinition,
  type TickInput,
  type TickSim,
} from '@caseno/shared/gaming';
import { AlertTriangle, Flame, HelpCircle, Play, RotateCcw, Sparkles, Timer } from 'lucide-react';
import { ambientManager, type AmbienceParams } from '../audio/AmbientManager';
import { playSound } from '../audio/SoundLibrary';
import { useGameAudio } from '../audio/useGameAudio';
import type { GameEngineProps } from '../core/types';
import {
  AdaptiveQualityMonitor,
  resolveEffectiveDpr,
  resolveEffectiveTargetFps,
} from '../graphics/AdaptiveQuality';
import { getGraphicsPreferences } from '../graphics/GraphicsPreferences';
import { hapticEngine } from '../haptics/HapticEngine';
import { fitBuffer } from '../kit/stage';
import type { TickEmit, TickHudChip, TickInputTuple } from '../tick/client-types';
import { StarFxEngine } from './canvas-fx';
import { setLastRoundInsight } from './round-insights';
import type { StarComboInfo, StarHowToStep, StarThemeSpec } from './StarGameHost';
import { detectViewportProfile } from './viewport';

export interface Star3DSceneContext<S extends TickSim = TickSim, A = unknown> {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sim: S;
  assets: A;
  low: boolean;
  reducedMotion: boolean;
}

export interface Star3DGame<
  C extends TickConfigBase = TickConfigBase,
  S extends TickSim = TickSim,
  U = Record<string, unknown>,
  A = unknown,
> {
  def: TickGameDefinition<C, S>;
  theme: StarThemeSpec;
  howToSteps: [StarHowToStep, StarHowToStep, StarHowToStep];
  loadAssets: () => Promise<A>;
  init3d: (ctx: Star3DSceneContext<S, A>) => U;
  update3d: (
    ctx: Star3DSceneContext<S, A>,
    ui: U,
    dtSec: number,
    nowSec: number,
    viewportWidth: number,
    viewportHeight: number,
    isTouch: boolean,
  ) => void;
  drawOverlay?: (
    g: CanvasRenderingContext2D,
    sim: S,
    ui: U,
    w: number,
    h: number,
    isTouch: boolean,
    fx: StarFxEngine,
  ) => void;
  drawHowToStep?: (
    g: CanvasRenderingContext2D,
    stepIndex: 0 | 1 | 2,
    tSec: number,
    w: number,
    h: number,
    assets: A,
  ) => void;
  pointerDown?: (sim: S, nx: number, ny: number, ui: U) => TickEmit;
  pointerMove?: (sim: S, nx: number, ny: number, ui: U) => TickEmit;
  pointerUp?: (sim: S, nx: number, ny: number, ui: U) => TickEmit;
  keyDown?: (sim: S, key: string, ui: U) => TickEmit;
  keyUp?: (sim: S, key: string, ui: U) => TickEmit;
  tick?: (sim: S, ui: U, keys: ReadonlySet<string>) => TickEmit;
  onFx?: (fx: TickFx, fxEngine: StarFxEngine, volume: number, sim: S, ui: U) => void;
  hud?: (sim: S, cfg: C) => TickHudChip[];
  comboOf?: (sim: S) => StarComboInfo;
  insightOf?: (sim: S, targetScore: number) => { statLabel: string; statValue: string; tip: string };
  audioParams?: (sim: S, cfg: C) => AmbienceParams;
  captureKeys?: string[];
  dispose3d?: (ui: U) => void;
  environmentSrc?: (assets: A) => string | undefined;
}

interface HudSnapshot {
  score: number;
  timeLeft: number;
  chips: TickHudChip[];
  combo: StarComboInfo;
}

const DRAW_ERROR_THRESHOLD = 3;
const TIMES_UP_TRANSITION_MS = 850;
const perGameErrors = new Map<string, number>();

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

const toList = (e: TickEmit): TickInputTuple[] => {
  if (!e) return [];
  return Array.isArray(e[0]) ? (e as TickInputTuple[]) : [e as TickInputTuple];
};

function HowToMiniCanvas<A>({
  stepIndex,
  assets,
  drawStep,
  reducedMotion,
}: {
  stepIndex: 0 | 1 | 2;
  assets: A;
  drawStep?: (
    g: CanvasRenderingContext2D,
    stepIndex: 0 | 1 | 2,
    tSec: number,
    w: number,
    h: number,
    assets: A,
  ) => void;
  reducedMotion: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !drawStep) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const W = 240;
    const H = 128;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    fitBuffer(canvas, W, H, dpr);

    let raf = 0;
    const t0 = performance.now();
    const render = (now: number) => {
      const tSec = reducedMotion ? 0.5 : (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      try {
        drawStep(g, stepIndex, tSec, W, H, assets);
      } catch {
        // Ignore
      }
      if (!reducedMotion) raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [assets, drawStep, reducedMotion, stepIndex]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="h-28 w-full rounded-xl border border-white/15 bg-black/35 object-contain"
    />
  );
}

export function Star3DHost<C extends TickConfigBase, S extends TickSim, U, A>(
  props: GameEngineProps & { game: Star3DGame<C, S, U, A> },
) {
  const [defaultMotionPreference] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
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
  const { theme } = game;

  const snapshotKey = useMemo(() => stableStringify(configSnapshot), [configSnapshot]);
  const config = useMemo(
    () => sanitizeTickConfig<C>(meta, JSON.parse(snapshotKey) as Record<string, unknown>),
    [snapshotKey, meta],
  );
  const target = props.targetScore ?? resolveDefaultTargetScore(config);

  const [assets, setAssets] = useState<A | null>(null);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [assetAttempt, setAssetAttempt] = useState(0);
  const [renderAttempt, setRenderAttempt] = useState(0);

  const [introOpen, setIntroOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('autoplay') !== '1';
  });
  const [activeStep, setActiveStep] = useState<0 | 1 | 2>(0);
  const [drawProblem, setDrawProblem] = useState(false);
  const [timesUpVisible, setTimesUpVisible] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    timeLeft: config.sessionDurationSeconds,
    chips: [],
    combo: { combo: 1, maxCombo: 5, bestCombo: 1 },
  });

  useEffect(() => {
    let cancelled = false;
    setAssets(null);
    setAssetError(null);
    game
      .loadAssets()
      .then((loaded) => {
        if (!cancelled) setAssets(loaded);
      })
      .catch(() => {
        if (!cancelled) setAssetError('Could not load 3D assets. Check your connection and retry.');
      });
    return () => {
      cancelled = true;
    };
  }, [game, assetAttempt]);

  useEffect(() => {
    if (!introOpen || reducedMotion) return;
    const id = window.setInterval(() => {
      setActiveStep((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    }, 2200);
    return () => window.clearInterval(id);
  }, [introOpen, reducedMotion]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const introOpenRef = useRef(introOpen);
  const mutedRef = useRef(muted);
  const onScoreRef = useRef(onScoreChange);
  const onCompleteRef = useRef(onComplete);
  const finishRef = useRef<(() => void) | null>(null);

  pausedRef.current = paused;
  introOpenRef.current = introOpen;
  mutedRef.current = muted;
  onScoreRef.current = onScoreChange;
  onCompleteRef.current = onComplete;

  useGameAudio(meta.id, {
    paused: paused || introOpen,
    muted,
    musicAllowed: config.soundEffectsEnabled,
  });

  const handleRetryRender = useCallback(() => {
    perGameErrors.set(meta.id, 0);
    setDrawProblem(false);
    setRenderAttempt((n) => n + 1);
  }, [meta.id]);

  const startFromIntro = useCallback(() => {
    if (config.soundEffectsEnabled && !mutedRef.current && config.masterVolume > 0) {
      playSound('ui.gameStart');
    }
    introOpenRef.current = false;
    setIntroOpen(false);
  }, [config.masterVolume, config.soundEffectsEnabled]);

  useEffect(() => {
    if (!assets || !stageRef.current) return;
    perGameErrors.set(meta.id, 0);
    setDrawProblem(false);
    setTimesUpVisible(false);

    const container = stageRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const overlayCtx = overlayCanvas?.getContext('2d') ?? null;

    const initialRect = container.getBoundingClientRect();
    let cw = Math.max(320, Math.round(initialRect.width) || 960);
    let ch = Math.max(240, Math.round(initialRect.height) || 560);
    let viewport = detectViewportProfile(cw, ch);

    const gfxPrefs = getGraphicsPreferences();
    const renderer = new THREE.WebGLRenderer({
      antialias: gfxPrefs.quality !== 'low',
      powerPreference: gfxPrefs.quality === 'low' ? 'low-power' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(cw, ch, false);
    renderer.shadowMap.enabled = gfxPrefs.quality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.className = 'block h-full w-full touch-none select-none';
    container.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(viewport.isCompactPhone ? 68 : 58, cw / ch, 0.1, 400);

    const sim = game.def.create(seed, config);
    const fxEngine = new StarFxEngine(reducedMotion);
    const ctx3d: Star3DSceneContext<S, A> = {
      renderer,
      scene,
      camera,
      sim,
      assets,
      low: gfxPrefs.quality === 'low',
      reducedMotion,
    };
    const ui = game.init3d(ctx3d);

    const inputs: TickInput[] = [];
    const keys = new Set<string>();
    const volume = () => (config.soundEffectsEnabled && !mutedRef.current ? config.masterVolume : 0);

    let done = false;
    let acc = 0;
    let last = performance.now();
    let hudTimer = 0;
    let lastScore = -1;
    let lastWarnSecond = -1;
    let finishTimer: number | null = null;

    const getCombo = (): StarComboInfo =>
      game.comboOf ? game.comboOf(sim) : { combo: 1, maxCombo: 5, bestCombo: 1 };

    const publishScore = () => {
      if (lastScore === sim.score) return;
      lastScore = sim.score;
      onScoreRef.current?.(sim.score);
    };

    const emitHud = () => {
      const timeLeft = Math.max(0, Math.ceil(config.sessionDurationSeconds - sim.elapsedMs / 1000));
      if (!done && !pausedRef.current && !introOpenRef.current && timeLeft >= 1 && timeLeft <= 5 && timeLeft !== lastWarnSecond) {
        lastWarnSecond = timeLeft;
        if (volume() > 0) playSound('game.timerWarn');
      }
      setHud({
        score: sim.score,
        timeLeft,
        chips: game.hud ? game.hud(sim, config) : [],
        combo: getCombo(),
      });
    };

    const submitCompletion = () => {
      const combo = getCombo();
      const insight = game.insightOf
        ? game.insightOf(sim, target)
        : {
            statLabel: 'Best Streak',
            statValue: `x${combo.bestCombo}`,
            tip:
              sim.score >= target
                ? 'Blistering 3D run! Keep your multiplier charged at higher tiers.'
                : 'Chain gates cleanly and use your boost/power moves at full charge.',
          };
      setLastRoundInsight({
        engineKey: meta.id,
        score: sim.score,
        targetScore: target,
        bestCombo: combo.bestCombo,
        statLabel: insight.statLabel,
        statValue: insight.statValue,
        tip: insight.tip,
      });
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
      const expiredByClock =
        (sim as { timeUp?: boolean }).timeUp === true ||
        sim.elapsedMs >= config.sessionDurationSeconds * 1000;
      if (!immediate && expiredByClock) {
        setTimesUpVisible(true);
        if (volume() > 0) playSound('ui.countdown');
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
      const vol = volume();
      for (const f of list) {
        if (f.kind === "stage") fxEngine.pop(meta.width/2,meta.height*.38,"Next stage · score saved","#b0ffdd",20);
        if (f.kind === 'hit') hapticEngine.trigger('game.ballImpact');
        else if (f.kind === 'miss' || f.kind === 'bad') hapticEngine.trigger('game.collision');
        else if (f.kind === 'milestone' || f.kind === 'clear') hapticEngine.trigger('game.levelComplete');
        else if (f.kind === 'score' || f.kind === 'good') hapticEngine.trigger('game.pickup');
        game.onFx?.(f, fxEngine, vol, sim, ui);
      }
    };

    const { aMax, xMax, yMax } = meta.inputBounds;
    const clampInt = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));
    const maxRate = Math.max(1, Math.min(11, meta.maxInputsPerSecond ?? 18));
    const recentInputTimes: number[] = [];

    const apply = (e: TickEmit) => {
      if (done || pausedRef.current || introOpenRef.current) return;
      for (const t of toList(e)) {
        if (done || sim.over) break;
        while (recentInputTimes.length > 0 && recentInputTimes[0]! <= sim.elapsedMs - 1000) {
          recentInputTimes.shift();
        }
        if (recentInputTimes.length >= maxRate) break;
        recentInputTimes.push(sim.elapsedMs);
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
      if (sim.over) finish(false);
    };

    const syncSize = () => {
      const r = container.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        cw = Math.round(r.width);
        ch = Math.round(r.height);
        viewport = detectViewportProfile(cw, ch);
        camera.aspect = cw / ch;
        camera.fov = viewport.isCompactPhone && ch > cw ? 68 : viewport.aspect > 1.85 ? 54 : 58;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch, false);
      }
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    if (ro) ro.observe(container);
    window.addEventListener('resize', syncSize);

    const toNorm = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      return { nx, ny };
    };

    let activePointerId: number | null = null;
    const targetEl = overlayCanvas ?? renderer.domElement;

    const onDown = (e: PointerEvent) => {
      if (pausedRef.current || done || introOpenRef.current) return;
      if (activePointerId !== null && activePointerId !== e.pointerId) return;
      activePointerId = e.pointerId;
      e.preventDefault();
      const { nx, ny } = toNorm(e);
      if (game.pointerDown) apply(game.pointerDown(sim, nx, ny, ui));
    };

    const onMove = (e: PointerEvent) => {
      if (pausedRef.current || done || introOpenRef.current) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      const { nx, ny } = toNorm(e);
      if (game.pointerMove) apply(game.pointerMove(sim, nx, ny, ui));
    };

    const onUp = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      const { nx, ny } = toNorm(e);
      if (game.pointerUp) apply(game.pointerUp(sim, nx, ny, ui));
    };

    const capture = new Set(game.captureKeys ?? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter']);
    const kd = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (capture.has(e.key)) e.preventDefault();
      if (introOpenRef.current && (e.key === ' ' || e.key === 'Enter')) {
        startFromIntro();
        return;
      }
      if (keys.has(e.key)) return;
      keys.add(e.key);
      if (game.keyDown) apply(game.keyDown(sim, e.key, ui));
    };
    const ku = (e: KeyboardEvent) => {
      keys.delete(e.key);
      if (game.keyUp) apply(game.keyUp(sim, e.key, ui));
    };
    const clearInputs = () => {
      keys.clear();
      activePointerId = null;
      hapticEngine.stopAll();
    };

    targetEl.addEventListener('pointerdown', onDown);
    targetEl.addEventListener('pointermove', onMove);
    targetEl.addEventListener('pointerup', onUp);
    targetEl.addEventListener('pointercancel', clearInputs);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', clearInputs);

    const qualityMonitor = new AdaptiveQualityMonitor();
    let renderAcc = 0;
    let raf = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const delta = Math.min(100, now - last);
      last = now;
      const prefs = getGraphicsPreferences();
      const tier = qualityMonitor.recordFrame(delta, prefs);
      const targetFps = resolveEffectiveTargetFps(prefs);

      if (!pausedRef.current && !done && !introOpenRef.current) {
        acc += delta;
        while (acc >= TICK_STEP_MS && !done) {
          acc -= TICK_STEP_MS;
          if (game.tick) apply(game.tick(sim, ui, keys));
          if (done) break;
          sim.step(TICK_STEP_MS);
          drainFx();
          publishScore();
          if (sim.over) finish(false);
        }
        hudTimer += delta;
        if (hudTimer >= 100) {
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
      renderer.setPixelRatio(activeDpr);
      fxEngine.update(delta / 1000);
      ctx3d.low = tier === 'low';

      try {
        game.update3d(ctx3d, ui, delta / 1000, now / 1000, cw, ch, viewport.isTouch);
        renderer.render(scene, camera);

        if (overlayCanvas && overlayCtx) {
          fitBuffer(overlayCanvas, cw, ch, activeDpr);
          overlayCtx.setTransform(activeDpr, 0, 0, activeDpr, 0, 0);
          overlayCtx.clearRect(0, 0, cw, ch);
          if (fxEngine.shakeAmt > 0 && tier !== 'low') {
            overlayCtx.translate((Math.random() - 0.5) * fxEngine.shakeAmt, (Math.random() - 0.5) * fxEngine.shakeAmt);
          }
          game.drawOverlay?.(overlayCtx, sim, ui, cw, ch, viewport.isTouch, fxEngine);
          if (tier !== 'low') fxEngine.draw(overlayCtx, cw, ch);
        }
        if ((perGameErrors.get(meta.id) ?? 0) > 0) perGameErrors.set(meta.id, 0);
      } catch {
        const nextErr = (perGameErrors.get(meta.id) ?? 0) + 1;
        perGameErrors.set(meta.id, nextErr);
        if (nextErr >= DRAW_ERROR_THRESHOLD) setDrawProblem(true);
      }
    };

    raf = requestAnimationFrame(frame);
    emitHud();

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', syncSize);
      targetEl.removeEventListener('pointerdown', onDown);
      targetEl.removeEventListener('pointermove', onMove);
      targetEl.removeEventListener('pointerup', onUp);
      targetEl.removeEventListener('pointercancel', clearInputs);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', clearInputs);
      if (finishTimer !== null) window.clearTimeout(finishTimer);
      finishRef.current = null;
      game.dispose3d?.(ui);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [assets, config, game, meta, reducedMotion, renderAttempt, seed, startFromIntro, target]);

  const lastFinish = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== lastFinish.current) {
      lastFinish.current = finishSignal;
      finishRef.current?.();
    }
  }, [finishSignal]);

  if (!assets) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center p-6 text-center text-white"
        style={{ background: theme.bgGradient }}
      >
        <div className="w-full max-w-xs rounded-3xl border border-white/15 bg-black/45 p-6 shadow-2xl backdrop-blur-md">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20"
            style={{ background: `${theme.accent}22`, color: theme.accent }}
          >
            <Sparkles className="h-6 w-6 motion-safe:animate-pulse" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-black tracking-tight">{meta.name}</h2>
          <p className="mt-1 text-xs text-white/75">{theme.tagline}</p>
          {assetError ? (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-rose-200">{assetError}</p>
              <button
                type="button"
                onClick={() => setAssetAttempt((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-slate-950"
                style={{ background: theme.accent }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full w-2/3 rounded-full motion-safe:animate-pulse"
                  style={{ background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary})` }}
                />
              </div>
              <p className="text-[11px] font-medium uppercase tracking-widest text-white/60">
                Loading 3D World…
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const mins = Math.floor(hud.timeLeft / 60);
  const secs = String(hud.timeLeft % 60).padStart(2, '0');
  const lastFiveSeconds = hud.timeLeft > 0 && hud.timeLeft <= 5 && !paused && !introOpen && !timesUpVisible;
  const pct = Math.min(100, Math.round((hud.score / Math.max(1, target)) * 100));
  const reached = hud.score >= target;
  const comboPct = Math.min(
    100,
    Math.round(((hud.combo.combo - 1) / Math.max(1, hud.combo.maxCombo - 1)) * 100),
  );
  const toneClass = (t?: TickHudChip['tone']) =>
    t === 'good'
      ? 'text-emerald-300'
      : t === 'bad'
        ? 'text-rose-300'
        : t === 'accent'
          ? 'text-amber-300'
          : 'text-white';

  return (
    <div className={fullscreen ? 'flex min-h-0 flex-1 flex-col gap-1.5' : 'flex flex-col gap-2'}>
      <div
        className="rounded-xl border border-white/10 px-2.5 py-1.5 text-white backdrop-blur-md"
        style={{ background: 'rgba(10, 14, 26, 0.88)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-semibold">
          <div className="flex items-center gap-2 font-mono" aria-live="polite">
            <span className="text-sm font-black tabular-nums">{hud.score.toLocaleString()}</span>
            <span className="text-white/55">/ {target.toLocaleString()}</span>
            {reached ? (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300 ring-1 ring-emerald-400/40">
                GOAL!
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono">
            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5">
              <Flame
                className="h-3 w-3"
                style={{ color: hud.combo.combo > 1 ? theme.accent : 'rgba(255,255,255,0.45)' }}
                aria-hidden="true"
              />
              <span
                className="text-[11px] font-extrabold"
                style={{ color: hud.combo.combo > 1 ? theme.accent : 'rgba(255,255,255,0.75)' }}
              >
                x{hud.combo.combo}
              </span>
              <span className="h-1 w-7 overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full transition-[width] duration-150"
                  style={{ width: `${comboPct}%`, background: theme.accent }}
                />
              </span>
            </div>

            {hud.chips.map((c) => (
              <span key={c.label} className="flex items-center gap-1">
                <span className="text-[10px] uppercase tracking-wide text-white/55">{c.label}</span>
                <span className={toneClass(c.tone)}>{c.value}</span>
              </span>
            ))}

            <button
              type="button"
              onClick={() => setIntroOpen(true)}
              aria-label="Show how to play"
              className="flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 hover:bg-white/15 hover:text-white"
            >
              <HelpCircle className="h-3 w-3" aria-hidden="true" />
            </button>

            <span
              data-testid="tick-hud-timer"
              className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold tabular-nums ${
                lastFiveSeconds
                  ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60 motion-safe:animate-pulse'
                  : 'bg-white/5 text-white'
              }`}
            >
              <Timer className="h-3 w-3" aria-hidden="true" /> {mins}:{secs}
            </span>
          </div>
        </div>

        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${pct}%`,
              background: reached
                ? 'linear-gradient(90deg, #34d399, #10b981)'
                : `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary})`,
            }}
          />
        </div>
      </div>

      <div
        ref={stageRef}
        className={`relative overflow-hidden ${fullscreen ? 'min-h-0 flex-1' : 'min-h-[420px] rounded-xl border border-white/15 sm:min-h-[540px]'}`}
      >
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 z-10 block h-full w-full touch-none select-none"
        />

        {lastFiveSeconds ? (
          <div
            aria-live="polite"
            data-testid="last-5-seconds-warning"
            className="pointer-events-none absolute inset-0 z-20 border-4 border-rose-500/55 motion-safe:animate-pulse"
          >
            <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-rose-400/60 bg-rose-950/85 px-3 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-rose-200 shadow-lg">
              {hud.timeLeft}s left
            </span>
          </div>
        ) : null}

        {introOpen ? (
          <div
            role="dialog"
            aria-label={`${meta.name} intro`}
            data-testid="star-intro-splash"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#040711]/72 p-3 backdrop-blur-[3px]"
          >
            <div className="flex w-full max-w-sm flex-col gap-3 rounded-3xl border border-white/15 bg-[#0b1122]/95 p-4 text-center text-white shadow-2xl">
              <div className="space-y-1">
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-slate-950"
                  style={{ background: theme.accent }}
                >
                  {theme.badgeText ?? '3D WebGL'}
                </span>
                <h2
                  className="text-2xl font-black tracking-tight"
                  style={{
                    fontFamily: 'var(--font-display)',
                    textShadow: `0 2px 18px ${theme.accent}55`,
                  }}
                >
                  {meta.name}
                </h2>
                <p className="text-xs text-white/75">{theme.tagline}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-2.5 text-left">
                {game.drawHowToStep ? (
                  <HowToMiniCanvas
                    stepIndex={activeStep}
                    assets={assets}
                    drawStep={game.drawHowToStep}
                    reducedMotion={reducedMotion}
                  />
                ) : null}
                <div className="mt-2 flex items-center gap-1.5">
                  {game.howToSteps.map((st, idx) => {
                    const active = idx === activeStep;
                    return (
                      <button
                        key={st.title}
                        type="button"
                        onClick={() => setActiveStep(idx as 0 | 1 | 2)}
                        className={`flex-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                          active ? 'text-slate-950' : 'bg-white/5 text-white/65 hover:bg-white/10'
                        }`}
                        style={active ? { background: theme.accent } : undefined}
                      >
                        {idx + 1}. {st.title}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 min-h-[2.25rem] text-center text-xs leading-snug text-white/85">
                  {game.howToSteps[activeStep].caption}
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 text-[11px] font-mono text-white/70">
                <span>Target: <strong className="text-white">{target.toLocaleString()}</strong></span>
                <span>•</span>
                <span>Round: <strong className="text-white">{config.sessionDurationSeconds}s</strong></span>
              </div>

              <button
                type="button"
                onClick={startFromIntro}
                data-testid="star-intro-start-btn"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.98]"
                style={{ background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentSecondary})` }}
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                {hud.score > 0 || hud.timeLeft < config.sessionDurationSeconds ? 'Resume Round' : 'Start Round'}
              </button>
            </div>
          </div>
        ) : null}

        {timesUpVisible ? (
          <div
            role="status"
            aria-live="assertive"
            data-testid="times-up-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070d]/82 backdrop-blur-sm"
          >
            <div className="rounded-2xl border border-amber-400/40 bg-slate-900/95 px-7 py-5 text-center text-white shadow-2xl">
              <p className="text-2xl font-extrabold tracking-tight text-amber-300">Time&apos;s up!</p>
              <p className="mt-1 font-mono text-sm text-white/85">
                Score: {hud.score.toLocaleString()} · Best Streak: x{hud.combo.bestCombo}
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
              <AlertTriangle className="mx-auto mb-2 h-7 w-7 text-amber-400" aria-hidden="true" />
              <p className="text-base font-bold">Game problem</p>
              <p className="mt-1 text-xs text-slate-300">
                The 3D view hit an error. Tap Retry to reset the display cleanly.
              </p>
              <button
                type="button"
                onClick={handleRetryRender}
                data-testid="game-draw-retry-btn"
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#80ffe1] to-[#61dcff] px-4 py-2 text-xs font-extrabold text-[#041621] transition hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          </div>
        ) : null}

        {paused && !introOpen ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070d]">
            <div className="rounded-xl border border-white/15 bg-slate-900/90 px-6 py-4 text-center text-white">
              <p className="text-lg font-bold">Paused</p>
              <p className="mt-1 text-xs text-slate-300">The 3D scene is hidden while paused.</p>
            </div>
          </div>
        ) : null}
      </div>

      {!fullscreen && <p className="text-center text-[11px] text-[var(--text-muted)]">{meta.controls}</p>}
    </div>
  );
}
