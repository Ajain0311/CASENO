import { useEffect, useMemo, useRef, useState } from 'react';
import * as Phaser from 'phaser';
import { Crosshair, Flame, ShieldAlert, Sparkles, Timer, Zap } from 'lucide-react';
import { sanitizeOceanHunterConfig } from '@caseno/shared/gaming';
import { Button } from '@/components/ui/button';
import type { GameEngineProps } from '../core/types';
import { OceanHunterScene, type OceanHunterHudSnapshot } from './OceanHunterScene';
import { oceanAudio } from './ocean-audio';

export default function OceanHunterGame({
  seed,
  difficulty,
  configSnapshot,
  paused,
  muted,
  fullscreen = false,
  reducedMotion = false,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<OceanHunterScene | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onCompleteRef = useRef(onComplete);
  onScoreRef.current = onScoreChange;
  onCompleteRef.current = onComplete;

  const config = useMemo(
    () => sanitizeOceanHunterConfig(configSnapshot, difficulty),
    [configSnapshot, difficulty],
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
  });

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new OceanHunterScene({
      config,
      seed,
      initialMuted: muted,
      initialPaused: paused,
      reducedMotion,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onScoreChange: (score) => onScoreRef.current(score),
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === '1') {
        setPower(1);
      } else if (e.key === '2') {
        setPower(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mins = Math.floor(hud.timeRemainingSeconds / 60);
  const secs = String(hud.timeRemainingSeconds % 60).padStart(2, '0');
  const defaultIdx = Math.max(0, config.entryFeeOptions.indexOf(config.defaultEntryFee));
  const activeTargetScore = config.targetScoreByFee[defaultIdx] ?? config.targetScoreByFee[2] ?? 7500;
  const goalRemaining = Math.max(0, activeTargetScore - hud.score);
  const goalPct = Math.min(100, Math.round((hud.score / Math.max(1, activeTargetScore)) * 100));
  const winPayout = Math.min(
    Math.round(config.defaultEntryFee * config.winMultiplier),
    config.maxPayoutPerSession,
  );
  const isCompetitive = config.gameMode === 'COMPETITIVE' && config.walletSettlementEnabled && config.defaultEntryFee > 0;

  return (
    <div className={fullscreen ? 'flex flex-1 min-h-0 flex-col gap-1.5' : 'flex flex-col gap-3'}>
      {/* Win Goal Progress Banner */}
      <div
        className={`rounded-lg border ${fullscreen ? 'px-2.5 py-1' : 'px-3.5 py-2.5'} ${
          goalRemaining === 0
            ? 'border-[var(--status-success)]/40 bg-[var(--status-success-bg)]'
            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
        }`}
      >
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-[var(--text-primary)]">
            {goalRemaining === 0
              ? `WIN GOAL REACHED! (${hud.score.toLocaleString()} / ${activeTargetScore.toLocaleString()} pts)`
              : `Win Goal: ${hud.score.toLocaleString()} / ${activeTargetScore.toLocaleString()} pts (${goalRemaining.toLocaleString()} more needed to WIN)`}
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            {isCompetitive
              ? `Entry: ${config.defaultEntryFee} Coins · Win Payout: ${winPayout} Coins`
              : `Target: ${activeTargetScore.toLocaleString()} pts · Practice mode`}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-base)]">
          <div
            className={`h-full transition-all duration-150 ${
              goalRemaining === 0 ? 'bg-[var(--status-success)]' : 'bg-[var(--accent-primary)]'
            }`}
            style={{ width: `${goalPct}%` }}
          />
        </div>
      </div>

      {/* Top Arcade Telemetry Bar */}
      <div className={fullscreen ? 'grid grid-cols-5 gap-1.5' : 'grid grid-cols-2 gap-2 sm:grid-cols-5'}>
        <div className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] ${fullscreen ? 'px-2 py-1' : 'px-3 py-2'}`}>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Credits</p>
          <p className={`font-mono font-bold text-[var(--text-primary)] ${fullscreen ? 'text-xs' : 'text-base'}`}>
            {hud.practiceCredits.toLocaleString()}
          </p>
        </div>
        <div className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] ${fullscreen ? 'px-2 py-1' : 'px-3 py-2'}`}>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Wave</p>
          <p className={`font-mono font-bold text-[var(--text-primary)] ${fullscreen ? 'text-xs' : 'text-base'}`}>
            {hud.level}/{hud.maxLevels}
          </p>
        </div>
        <div className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] ${fullscreen ? 'px-2 py-1' : 'px-3 py-2'}`}>
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            <Timer className="h-3 w-3" /> Time
          </p>
          <p className={`font-mono font-bold text-[var(--text-primary)] ${fullscreen ? 'text-xs' : 'text-base'}`}>
            {mins}:{secs}
          </p>
        </div>
        <div className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] ${fullscreen ? 'px-2 py-1' : 'px-3 py-2'}`}>
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            <Flame className="h-3 w-3" /> Combo
          </p>
          <p className={`font-mono font-bold text-[var(--accent-primary)] ${fullscreen ? 'text-xs' : 'text-base'}`}>
            {hud.combo}x
          </p>
        </div>
        <div className={`${fullscreen ? '' : 'col-span-2 sm:col-span-1 '}rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] ${fullscreen ? 'px-2 py-1' : 'px-3 py-2'}`}>
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            <Sparkles className="h-3 w-3" /> Hits
          </p>
          <p className={`font-mono font-bold text-[var(--text-primary)] ${fullscreen ? 'text-xs' : 'text-base'}`}>
            {hud.totalCaptured} {hud.bossesDefeated > 0 ? `(${hud.bossesDefeated}B)` : ''}
          </p>
        </div>
      </div>

      {/* Boss HP Bar */}
      {hud.bossActive ? (
        <div className="rounded-lg border border-[var(--status-danger)]/40 bg-[var(--status-danger-bg)] px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--status-danger)]">
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" /> BOSS: {hud.bossActive.name}
            </span>
            <span className="font-mono">
              {hud.bossActive.hp} / {hud.bossActive.maxHp} HP
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-base)]">
            <div
              className="h-full bg-[var(--status-danger)] transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossActive.hp / hud.bossActive.maxHp) * 100))}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      {/* Phaser Canvas Host */}
      <div className={`relative overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[#03192b] shadow-inner touch-none overscroll-none ${fullscreen ? 'flex-1 min-h-0 flex items-center justify-center' : ''}`}>
        <div
          ref={hostRef}
          className={fullscreen ? 'h-full w-full touch-none select-none' : 'aspect-[16/9] w-full touch-none select-none'}
          aria-label="Ocean Hunter underwater arcade canvas"
        />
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
              <p className="text-lg font-bold">Dive Paused</p>
              <p className="mt-1 text-xs text-slate-300">Press Resume in the header to continue hunting.</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Cannon & Session Controls */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] ${fullscreen ? 'px-2.5 py-1' : 'px-3 py-2.5'}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <Crosshair className="h-3.5 w-3.5" /> Cannon Power:
          </span>
          {[1, 2, 3].map((lvl) => (
            <Button
              key={lvl}
              size="sm"
              variant={power === lvl ? 'primary' : 'outline'}
              onClick={() => setPower(lvl)}
            >
              {lvl}x
            </Button>
          ))}
          {config.multiShotEnabled ? (
            <Button
              size="sm"
              variant={multiShot ? 'primary' : 'outline'}
              onClick={() => setMultiShot((v) => !v)}
            >
              <Zap className="mr-1 h-3.5 w-3.5" />
              Spread {multiShot ? 'ON' : 'OFF'}
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--text-muted)]">
            {isCompetitive
              ? `Entry: ${config.defaultEntryFee} Coins · Win (${activeTargetScore.toLocaleString()}+ pts): +${winPayout} Coins`
              : `Win Goal: ${activeTargetScore.toLocaleString()}+ pts · Practice mode`}
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => sceneRef.current?.finishEarly()}
          >
            Finish & Submit Score
          </Button>
        </div>
      </div>
      {!fullscreen && (
        <p className="text-center text-[11px] text-[var(--text-muted)]">
          Controls: Drag/Aim &amp; Tap or Fire button • Keys: A/D or &larr;/&rarr; rotate, Space fire, 1/2 power, P/Esc pause, F fullscreen
        </p>
      )}
    </div>
  );
}
