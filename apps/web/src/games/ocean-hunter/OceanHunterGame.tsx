import { useEffect, useMemo, useRef, useState } from 'react';
import * as Phaser from 'phaser';
import { Flame, ShieldAlert, Timer, Zap } from 'lucide-react';
import { sanitizeOceanHunterConfig } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { OceanHunterScene, type OceanHunterHudSnapshot } from './OceanHunterScene';
import { oceanAudio } from './ocean-audio';

/** JSON.stringify with sorted keys so equal configs always produce the same string. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export default function OceanHunterGame({
  seed,
  difficulty,
  configSnapshot,
  targetScore,
  paused,
  muted,
  fullscreen = false,
  reducedMotion = false,
  finishSignal = 0,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<OceanHunterScene | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onCompleteRef = useRef(onComplete);
  onScoreRef.current = onScoreChange;
  onCompleteRef.current = onComplete;

  // The server returns a fresh configSnapshot object after every pause/resume. Key the game on
  // its serialized content so those refreshes never tear down and restart a running round.
  const snapshotKey = useMemo(() => stableStringify(configSnapshot), [configSnapshot]);
  const config = useMemo(
    () => sanitizeOceanHunterConfig(JSON.parse(snapshotKey) as Record<string, unknown>, difficulty),
    [snapshotKey, difficulty],
  );

  const [power, setPower] = useState(() => Math.min(3, Math.max(1, config.cannonPower)));
  const [multiShot, setMultiShot] = useState(false);
  const [hud, setHud] = useState<OceanHunterHudSnapshot>({
    score: 0,
    practiceCredits: config.practiceCreditsPerSession,
    level: 1,
    maxLevels: config.maxLevels,
    timeRemainingSeconds: config.sessionDurationSeconds,
    combo: 1,
    shotsFired: 0,
    shotsHit: 0,
    totalCaptured: 0,
    bossesDefeated: 0,
    bossActive: null,
    jammed: false,
    frenzy: false,
    jellyZaps: 0,
  });

  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  pausedRef.current = paused;
  mutedRef.current = muted;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new OceanHunterScene({
      config,
      seed,
      initialMuted: mutedRef.current,
      initialPaused: pausedRef.current,
      reducedMotion,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onScoreChange: (score) => onScoreRef.current?.(score),
      onComplete: (payload) => onCompleteRef.current(payload),
    });
    sceneRef.current = scene;

    const game = new Phaser.Game({
      type: config.graphicsQuality === 'low' ? Phaser.CANVAS : Phaser.AUTO,
      parent: container,
      width: 960,
      height: 560,
      backgroundColor: '#03192b',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      render: {
        antialias: config.graphicsQuality !== 'low',
        powerPreference: config.graphicsQuality === 'low' ? 'low-power' : 'high-performance',
      },
      scene: [scene],
    });

    const refreshScale = () => {
      game.scale.refresh();
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refreshScale) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', refreshScale);
    window.addEventListener('orientationchange', refreshScale);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', refreshScale);
      window.removeEventListener('orientationchange', refreshScale);
      oceanAudio.stopAmbientMusic();
      sceneRef.current = null;
      game.destroy(true);
    };
  }, [config, seed, reducedMotion]);

  useEffect(() => {
    sceneRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    sceneRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    sceneRef.current?.setPowerMultiplier(power);
  }, [power]);

  useEffect(() => {
    sceneRef.current?.setMultiShot(multiShot);
  }, [multiShot]);

  // Exit / "End Round" from the shell: end the round now and submit it for server verification.
  const lastFinishSignal = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== lastFinishSignal.current) {
      lastFinishSignal.current = finishSignal;
      sceneRef.current?.finishEarly();
    }
  }, [finishSignal]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === '1') setPower(1);
      else if (e.key === '2') setPower(2);
      else if (e.key === '3') setPower(3);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mins = Math.floor(hud.timeRemainingSeconds / 60);
  const secs = String(hud.timeRemainingSeconds % 60).padStart(2, '0');
  const defaultIdx = Math.max(0, config.entryFeeOptions.indexOf(config.defaultEntryFee));
  const activeTargetScore = targetScore ?? config.targetScoreByFee[defaultIdx] ?? config.targetScoreByFee[2] ?? 7500;
  const goalReached = hud.score >= activeTargetScore;
  const goalPct = Math.min(100, Math.round((hud.score / Math.max(1, activeTargetScore)) * 100));
  const chip = 'rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1';

  return (
    <div className={fullscreen ? 'flex min-h-0 flex-1 flex-col gap-1.5' : 'flex flex-col gap-2'}>
      {/* Compact HUD: score vs goal, time, wave, combo */}
      <div className={`${chip} ${goalReached ? 'border-[var(--status-success)]/50' : ''}`}>
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[var(--text-primary)]">
          <span className="font-mono">
            {hud.score.toLocaleString()} <span className="text-[var(--text-muted)]">/ {activeTargetScore.toLocaleString()}</span>
            {goalReached ? <span className="ml-2 text-[var(--status-success)]">GOAL!</span> : null}
          </span>
          <span className="flex items-center gap-3 font-mono">
            <span className="flex items-center gap-1">
              <Timer className="h-3 w-3" /> {mins}:{secs}
            </span>
            <span>
              W{hud.level}/{hud.maxLevels}
            </span>
            <span className="flex items-center gap-1 text-[var(--accent-primary)]">
              <Flame className="h-3 w-3" /> {hud.combo}x
            </span>
          </span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-base)]">
          <div
            className={`h-full transition-[width] duration-150 ${goalReached ? 'bg-[var(--status-success)]' : 'bg-[var(--accent-primary)]'}`}
            style={{ width: `${goalPct}%` }}
          />
        </div>
      </div>

      {/* Phaser canvas */}
      <div
        className={`relative touch-none overscroll-none overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[#03192b] ${
          fullscreen ? 'flex min-h-0 flex-1 items-center justify-center' : ''
        }`}
      >
        <div
          ref={hostRef}
          className={fullscreen ? 'h-full w-full touch-none select-none' : 'aspect-[16/9] w-full touch-none select-none'}
          aria-label="Ocean Hunter underwater arcade canvas"
        />

        {/* Status chips over the canvas */}
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          {hud.frenzy ? (
            <span className="rounded bg-red-500/85 px-2 py-0.5 text-[11px] font-bold uppercase text-white">Frenzy</span>
          ) : null}
          {hud.bossActive ? (
            <div className="w-44 rounded bg-black/55 px-2 py-1 text-[11px] text-white">
              <div className="mb-0.5 flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1">
                  <ShieldAlert className="h-3 w-3 text-red-400" /> Kraken
                </span>
                <span className="font-mono">{hud.bossActive.hp}/{hud.bossActive.maxHp}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.bossActive.hp / hud.bossActive.maxHp) * 100))}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>

        {!paused ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              sceneRef.current?.setHoldFire(true);
            }}
            onPointerUp={() => sceneRef.current?.setHoldFire(false)}
            onPointerLeave={() => sceneRef.current?.setHoldFire(false)}
            onPointerCancel={() => sceneRef.current?.setHoldFire(false)}
            className="absolute bottom-3 right-3 z-20 flex h-14 w-14 touch-none select-none items-center justify-center rounded-full border-2 border-sky-300/70 bg-sky-500/85 text-xs font-bold uppercase tracking-wider text-white shadow-lg active:scale-95"
            aria-label="Fire cannon"
          >
            Fire
          </button>
        ) : null}
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[#03192b]/75 backdrop-blur-sm">
            <div className="rounded-xl border border-white/15 bg-slate-900/90 px-6 py-4 text-center text-white">
              <p className="text-lg font-bold">Paused</p>
              <p className="mt-1 text-xs text-slate-300">Press Resume to keep hunting.</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Cannon controls */}
      <div className={`${chip} flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Power</span>
          {[1, 2, 3].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setPower(lvl)}
              aria-pressed={power === lvl}
              className={`h-7 min-w-9 rounded-md border px-2 text-xs font-bold ${
                power === lvl
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              {lvl}x
            </button>
          ))}
          {config.multiShotEnabled ? (
            <button
              type="button"
              onClick={() => setMultiShot((v) => !v)}
              aria-pressed={multiShot}
              className={`ml-1 flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-bold ${
                multiShot
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <Zap className="h-3 w-3" /> Spread
            </button>
          ) : null}
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">
          {hud.jammed ? 'Cannon jammed!' : 'Higher power = harder hit, slower reload'}
        </span>
      </div>
      {!fullscreen && (
        <p className="text-center text-[11px] text-[var(--text-muted)]">
          Tap / click to fire - A/D or arrows aim, Space fire, 1/2/3 power, P pause
        </p>
      )}
    </div>
  );
}
