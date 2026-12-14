import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BRICK_COLS,
  BRICK_GAP,
  BRICK_H,
  BRICK_LEFT,
  BRICK_PADDLE_H,
  BRICK_PADDLE_Y,
  BRICK_ROWS,
  BRICK_TOP,
  BRICK_W,
  BrickBlitzSim,
  FRUIT_BASKET_H,
  FRUIT_BASKET_Y,
  FruitCatchSim,
  PADDLE_HEIGHT,
  PADDLE_STEP_MS,
  PADDLE_WIDTH,
  resolveDefaultTargetScore,
  sanitizeBrickBlitzConfig,
  sanitizeFruitCatchConfig,
  type PaddleMove,
} from '@caseno/shared/gaming';
import { Heart, Timer } from 'lucide-react';
import type { GameEngineProps } from '../core/types';

type Kind = 'fruit' | 'brick';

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
function blip(on: boolean, muted: boolean, vol: number, f0: number, f1: number, dur: number, type: OscillatorType = 'triangle'): void {
  if (!on || muted || vol <= 0 || typeof window === 'undefined') return;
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
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.06 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    // audio blocked before a user gesture
  }
}

const FRUIT_EMOJI: Record<string, string> = { apple: '🍎', banana: '🍌', cherry: '🍒', golden: '⭐', bomb: '💣' };
const ROW_COLORS = ['#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6'];

interface Pop {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

interface HudState {
  score: number;
  lives: number;
  maxLives: number;
  timeLeft: number;
  combo: number;
  level: number;
}

function PaddleCanvasGame(props: GameEngineProps & { kind: Kind }) {
  const {
    kind,
    seed,
    difficulty,
    configSnapshot,
    paused,
    muted,
    fullscreen = false,
    reducedMotion = false,
    finishSignal = 0,
    onScoreChange,
    onComplete,
  } = props;

  const snapshotKey = useMemo(() => stableStringify(configSnapshot), [configSnapshot]);
  const config = useMemo(() => {
    const raw = JSON.parse(snapshotKey) as Record<string, unknown>;
    return kind === 'fruit' ? sanitizeFruitCatchConfig(raw, difficulty) : sanitizeBrickBlitzConfig(raw, difficulty);
  }, [snapshotKey, difficulty, kind]);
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

  const [hud, setHud] = useState<HudState>({
    score: 0,
    lives: config.startLives,
    maxLives: config.startLives,
    timeLeft: config.sessionDurationSeconds,
    combo: 1,
    level: 1,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sim =
      kind === 'fruit'
        ? new FruitCatchSim(seed, config as ReturnType<typeof sanitizeFruitCatchConfig>)
        : new BrickBlitzSim(seed, config as ReturnType<typeof sanitizeBrickBlitzConfig>);
    const moves: PaddleMove[] = [];
    const keys = { left: false, right: false };
    const pops: Pop[] = [];
    const stars = Array.from({ length: 40 }, (_, i) => ({ x: (i * 97) % PADDLE_WIDTH, y: (i * 61) % PADDLE_HEIGHT, s: 0.4 + (i % 3) * 0.3 }));
    let done = false;
    let acc = 0;
    let last = performance.now();
    let hudTimer = 0;
    let lastScore = 0;
    let raf = 0;
    const sfx = config.soundEffectsEnabled;
    const vol = config.masterVolume;

    const log = () => {
      const x = sim.targetX;
      const prev = moves[moves.length - 1];
      if (prev && prev.x === x) return;
      if (prev && prev.tMs === sim.elapsedMs) prev.x = x;
      else moves.push({ tMs: sim.elapsedMs, x });
    };
    const steer = (clientX: number) => {
      if (pausedRef.current || done) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      sim.setTargetX(((clientX - rect.left) / rect.width) * PADDLE_WIDTH);
      log();
    };

    const finish = () => {
      if (done) return;
      done = true;
      emitHud();
      onCompleteRef.current({
        reportedScore: sim.score,
        durationSeconds: Math.round(sim.elapsedMs / 1000),
        elapsedMs: sim.elapsedMs,
        moves,
        clientOutcome: sim.score >= target ? 'WIN' : 'LOSS',
      });
    };
    finishRef.current = finish;

    function emitHud() {
      setHud({
        score: sim.score,
        lives: Math.max(0, sim.lives),
        maxLives: config.startLives,
        timeLeft: Math.max(0, Math.ceil(config.sessionDurationSeconds - sim.elapsedMs / 1000)),
        combo: kind === 'fruit' ? (sim as FruitCatchSim).multiplier() : (sim as BrickBlitzSim).combo,
        level: kind === 'brick' ? (sim as BrickBlitzSim).level : (sim as FruitCatchSim).getWave(),
      });
    }

    const onPointer = (e: PointerEvent) => steer(e.clientX);
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture?.(e.pointerId);
      steer(e.clientX);
    };
    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keys.left = down;
        e.preventDefault();
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keys.right = down;
        e.preventDefault();
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const speed = kind === 'fruit' ? (config as { basketSpeed: number }).basketSpeed : (config as { paddleSpeed: number }).paddleSpeed;

    const stepOnce = () => {
      if (keys.left !== keys.right) {
        sim.setTargetX(sim.targetX + (keys.right ? 1 : -1) * speed * (PADDLE_STEP_MS / 1000));
        log();
      }
      const ev = sim.step(PADDLE_STEP_MS);
      if (kind === 'fruit') {
        const e = ev as ReturnType<FruitCatchSim['step']>;
        for (const c of e.caught) {
          pops.push({ x: c.x, y: c.y - 10, text: c.combo > 1 ? `+${c.earned} x${c.combo}` : `+${c.earned}`, color: c.kind === 'golden' ? '#fde047' : '#e2e8f0', age: 0 });
          blip(sfx, mutedRef.current, vol, 600 + Math.min(c.combo, 5) * 80, 900, 0.08);
        }
        if (e.bombHit) blip(sfx, mutedRef.current, vol, 180, 60, 0.3, 'sawtooth');
        else if (e.lifeLost) blip(sfx, mutedRef.current, vol, 220, 90, 0.2, 'sawtooth');
      } else {
        const e = ev as ReturnType<BrickBlitzSim['step']>;
        for (const h of e.brickHit) {
          if (h.destroyed) pops.push({ x: h.x, y: h.y, text: `+${h.earned}`, color: '#fde68a', age: 0 });
          blip(sfx, mutedRef.current, vol, h.destroyed ? 700 : 480, h.destroyed ? 1000 : 520, 0.06);
        }
        if (e.paddleHit) blip(sfx, mutedRef.current, vol, 330, 330, 0.05, 'square');
        if (e.lostBall) blip(sfx, mutedRef.current, vol, 200, 60, 0.35, 'sawtooth');
        if (e.levelCleared) blip(sfx, mutedRef.current, vol, 500, 1200, 0.3);
      }
      if (sim.score !== lastScore) {
        lastScore = sim.score;
        onScoreRef.current?.(sim.score);
      }
      if (sim.over) finish();
    };

    const draw = () => {
      const g = ctx;
      const grd = g.createLinearGradient(0, 0, 0, PADDLE_HEIGHT);
      if (kind === 'fruit') {
        grd.addColorStop(0, '#0f2a1d');
        grd.addColorStop(1, '#14532d');
      } else {
        grd.addColorStop(0, '#0b1020');
        grd.addColorStop(1, '#1e1b4b');
      }
      g.fillStyle = grd;
      g.fillRect(0, 0, PADDLE_WIDTH, PADDLE_HEIGHT);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (const s of stars) g.fillRect(s.x, s.y, s.s * 2, s.s * 2);

      if (kind === 'fruit') {
        const s = sim as FruitCatchSim;
        g.font = '30px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (const it of s.items) g.fillText(FRUIT_EMOJI[it.kind]!, it.x, it.y);
        const w = (config as { basketWidth: number }).basketWidth;
        const bx = s.basketX - w / 2;
        g.fillStyle = '#b45309';
        g.beginPath();
        g.roundRect(bx, FRUIT_BASKET_Y, w, FRUIT_BASKET_H, [4, 4, 14, 14]);
        g.fill();
        g.strokeStyle = '#fcd34d';
        g.lineWidth = 2;
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.lineWidth = 1;
        for (let x = bx + 12; x < bx + w - 6; x += 12) {
          g.beginPath();
          g.moveTo(x, FRUIT_BASKET_Y + 3);
          g.lineTo(x, FRUIT_BASKET_Y + FRUIT_BASKET_H - 3);
          g.stroke();
        }
      } else {
        const s = sim as BrickBlitzSim;
        for (const b of s.bricks) {
          const x = BRICK_LEFT + b.col * (BRICK_W + BRICK_GAP);
          const y = BRICK_TOP + b.row * (BRICK_H + BRICK_GAP);
          g.fillStyle = ROW_COLORS[b.row % ROW_COLORS.length]!;
          g.globalAlpha = b.maxHp > 1 && b.hp < b.maxHp ? 0.55 : 1;
          g.beginPath();
          g.roundRect(x, y, BRICK_W, BRICK_H, 4);
          g.fill();
          g.globalAlpha = 1;
          if (b.maxHp > 1) {
            g.strokeStyle = 'rgba(255,255,255,0.85)';
            g.lineWidth = b.hp > 1 ? 3 : 1;
            g.stroke();
          }
        }
        const pw = (config as { paddleWidth: number }).paddleWidth;
        g.fillStyle = '#e2e8f0';
        g.beginPath();
        g.roundRect(s.paddleX - pw / 2, BRICK_PADDLE_Y, pw, BRICK_PADDLE_H, 7);
        g.fill();
        g.fillStyle = '#38bdf8';
        g.beginPath();
        g.arc(s.bx, s.by, (config as { ballRadius: number }).ballRadius, 0, Math.PI * 2);
        g.fill();
        if (s.serving) {
          g.fillStyle = 'rgba(255,255,255,0.7)';
          g.font = 'bold 16px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText('Get ready…', PADDLE_WIDTH / 2, PADDLE_HEIGHT / 2 + 120);
        }
      }
      for (let i = pops.length - 1; i >= 0; i -= 1) {
        const p = pops[i]!;
        p.age += 1;
        p.y -= 0.8;
        g.globalAlpha = Math.max(0, 1 - p.age / 40);
        g.fillStyle = p.color;
        g.font = 'bold 16px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(p.text, p.x, p.y);
        g.globalAlpha = 1;
        if (p.age >= 40) pops.splice(i, 1);
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const delta = Math.min(100, now - last);
      last = now;
      if (!pausedRef.current && !done) {
        acc += delta;
        while (acc >= PADDLE_STEP_MS && !done) {
          acc -= PADDLE_STEP_MS;
          stepOnce();
        }
        hudTimer += delta;
        if (hudTimer >= 120) {
          hudTimer = 0;
          emitHud();
        }
      }
      draw();
    };
    raf = requestAnimationFrame(frame);
    void reducedMotion;

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      finishRef.current = null;
    };
  }, [config, seed, kind, target, reducedMotion]);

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
              {Array.from({ length: hud.maxLives }).map((_, i) => (
                <Heart key={i} className={`h-3.5 w-3.5 ${i < hud.lives ? 'fill-red-500 text-red-500' : 'text-white/25'}`} />
              ))}
            </span>
            <span className="flex items-center gap-1">
              <Timer className="h-3 w-3" /> {mins}:{secs}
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
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-[var(--border-strong)] bg-black ${fullscreen ? 'min-h-0 flex-1' : ''}`}
        style={fullscreen ? { containerType: 'size' } : undefined}
      >
        <canvas
          ref={canvasRef}
          width={PADDLE_WIDTH}
          height={PADDLE_HEIGHT}
          aria-label={kind === 'fruit' ? 'Fruit Catch game canvas' : 'Brick Blitz game canvas'}
          className="touch-none select-none"
          style={
            fullscreen
              ? { width: 'min(100cqw, calc(100cqh * 0.75))', height: 'min(100cqh, calc(100cqw / 0.75))' }
              : { width: 'min(100%, 420px)', aspectRatio: '3 / 4', height: 'auto' }
          }
        />
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <div className="rounded-xl border border-white/15 bg-slate-900/90 px-6 py-4 text-center text-white">
              <p className="text-lg font-bold">Paused</p>
              <p className="mt-1 text-xs text-slate-300">Press Resume to continue.</p>
            </div>
          </div>
        ) : null}
      </div>
      {!fullscreen && (
        <p className="text-center text-[11px] text-[var(--text-muted)]">
          Drag or use Left/Right (A/D) to move - {kind === 'fruit' ? 'catch fruit, dodge bombs' : 'keep the ball alive, clear every brick'}
        </p>
      )}
    </div>
  );
}

export default PaddleCanvasGame;
export { BRICK_COLS, BRICK_ROWS };
