import { useEffect, useMemo, useRef, useState } from 'react';
import * as Phaser from 'phaser';
import { Bomb, Heart, Shield, Timer } from 'lucide-react';
import { sanitizeNovaRaidConfig, resolveDefaultTargetScore } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { useGameAudio } from '../audio/useGameAudio';
import { NovaRaidScene, type NovaHudSnapshot } from './NovaRaidScene';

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

export default function NovaRaidGame({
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
  const sceneRef = useRef<NovaRaidScene | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onCompleteRef = useRef(onComplete);
  onScoreRef.current = onScoreChange;
  onCompleteRef.current = onComplete;
  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  pausedRef.current = paused;
  mutedRef.current = muted;

  const snapshotKey = useMemo(() => stableStringify(configSnapshot), [configSnapshot]);
  const config = useMemo(
    () => sanitizeNovaRaidConfig(JSON.parse(snapshotKey) as Record<string, unknown>, difficulty),
    [snapshotKey, difficulty],
  );
  const target = targetScore ?? resolveDefaultTargetScore(config);

  useGameAudio('nova-raid', {
    paused,
    muted,
    musicAllowed: config.soundEffectsEnabled,
  });

  const [hud, setHud] = useState<NovaHudSnapshot>({
    score: 0,
    lives: config.startLives,
    maxLives: config.startLives,
    bombs: config.startBombs,
    wave: 1,
    maxWaves: config.maxWaves,
    timeRemainingSeconds: config.sessionDurationSeconds,
    combo: 1,
    weaponLevel: 1,
    shield: false,
    boss: null,
  });

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    const scene = new NovaRaidScene({
      config,
      seed,
      initialMuted: mutedRef.current,
      initialPaused: pausedRef.current,
      reducedMotion,
      onHudUpdate: (s) => setHud(s),
      onScoreChange: (s) => onScoreRef.current?.(s),
      onComplete: (p) => onCompleteRef.current(p),
    });
    sceneRef.current = scene;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: container,
      width: 960,
      height: 560,
      backgroundColor: '#050816',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [scene],
    });
    const refresh = () => game.scale.refresh();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refresh) : null;
    ro?.observe(container);
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      sceneRef.current = null;
      game.destroy(true);
    };
  }, [config, seed, reducedMotion]);

  useEffect(() => sceneRef.current?.setPaused(paused), [paused]);
  useEffect(() => sceneRef.current?.setMuted(muted), [muted]);

  const lastFinish = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== lastFinish.current) {
      lastFinish.current = finishSignal;
      sceneRef.current?.finishEarly();
    }
  }, [finishSignal]);

  const mins = Math.floor(hud.timeRemainingSeconds / 60);
  const secs = String(hud.timeRemainingSeconds % 60).padStart(2, '0');
  const pct = Math.min(100, Math.round((hud.score / Math.max(1, target)) * 100));
  const reached = hud.score >= target;
  const chip = 'rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1';

  return (
    <div className={fullscreen ? 'flex min-h-0 flex-1 flex-col gap-1.5' : 'flex flex-col gap-2'}>
      <div className={chip}>
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[var(--text-primary)]">
          <span className="font-mono">
            {hud.score.toLocaleString()} <span className="text-[var(--text-muted)]">/ {target.toLocaleString()}</span>
            {reached ? <span className="ml-2 text-[var(--status-success)]">GOAL!</span> : null}
          </span>
          <span className="flex items-center gap-3 font-mono">
            <span className="flex items-center gap-1">
              <Timer className="h-3 w-3" /> {mins}:{secs}
            </span>
            <span>
              W{hud.wave}/{hud.maxWaves}
            </span>
            <span className="text-[var(--accent-primary)]">x{hud.combo}</span>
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
        className={`relative touch-none overscroll-none overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[#050816] ${
          fullscreen ? 'flex min-h-0 flex-1 items-center justify-center' : ''
        }`}
      >
        <div
          ref={hostRef}
          className={fullscreen ? 'h-full w-full touch-none select-none' : 'aspect-[16/9] w-full touch-none select-none'}
          aria-label="Nova Raid space shooter canvas"
        />
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          <div className="flex items-center gap-1 rounded bg-black/55 px-2 py-1 text-white">
            {Array.from({ length: hud.maxLives }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 ${i < hud.lives ? 'fill-red-500 text-red-500' : 'text-white/30'}`}
              />
            ))}
            {hud.shield ? <Shield className="ml-1 h-4 w-4 text-sky-300" /> : null}
            <span className="ml-1 text-[10px] font-bold uppercase text-amber-300">PWR {hud.weaponLevel}</span>
          </div>
          {hud.boss ? (
            <div className="w-44 rounded bg-black/55 px-2 py-1 text-[11px] text-white">
              <div className="mb-0.5 flex justify-between font-semibold">
                <span>Mothership</span>
                <span className="font-mono">{hud.boss.hp}/{hud.boss.maxHp}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-fuchsia-500" style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%` }} />
              </div>
            </div>
          ) : null}
        </div>
        {!paused ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              sceneRef.current?.triggerBomb();
            }}
            disabled={hud.bombs <= 0}
            className="absolute bottom-3 right-3 z-20 flex h-14 w-14 touch-none select-none flex-col items-center justify-center rounded-full border-2 border-violet-300/70 bg-violet-600/85 text-white shadow-lg active:scale-95 disabled:opacity-40"
            aria-label={`Nova bomb (${hud.bombs} left)`}
          >
            <Bomb className="h-5 w-5" />
            <span className="text-[10px] font-bold">{hud.bombs}</span>
          </button>
        ) : null}
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[#050816]/75 backdrop-blur-sm">
            <div className="rounded-xl border border-white/15 bg-slate-900/90 px-6 py-4 text-center text-white">
              <p className="text-lg font-bold">Paused</p>
              <p className="mt-1 text-xs text-slate-300">Press Resume to keep flying.</p>
            </div>
          </div>
        ) : null}
      </div>
      {!fullscreen && (
        <p className="text-center text-[11px] text-[var(--text-muted)]">
          Move pointer / finger up and down to steer - auto-fire - Space or B for a bomb - W/S or arrows to steer - P pause
        </p>
      )}
    </div>
  );
}
