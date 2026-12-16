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
import { playGameSound } from '../audio/GameSoundBank';
import { useGameAudio } from '../audio/useGameAudio';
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

function blip(
  on: boolean,
  muted: boolean,
  vol: number,
  gameId: 'fruit-catch' | 'brick-blitz',
  eventId: string,
  step?: number,
): void {
  if (!on || muted || vol <= 0 || typeof window === 'undefined') return;
  playGameSound(gameId, eventId, { volumeScale: vol, step });
}

const ROW_COLORS = ['#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6'];

interface Pop {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  age: number;
  maxAge: number;
}

interface Ring {
  x: number;
  y: number;
  color: string;
  age: number;
}

let orchardCache: HTMLCanvasElement | null = null;
function getOrchardBackdrop(): HTMLCanvasElement {
  if (orchardCache) return orchardCache;
  const c = document.createElement('canvas');
  c.width = PADDLE_WIDTH;
  c.height = PADDLE_HEIGHT;
  const g = c.getContext('2d');
  if (!g) return c;

  const sky = g.createLinearGradient(0, 0, 0, PADDLE_HEIGHT);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(0.55, '#bae6fd');
  sky.addColorStop(0.82, '#fef9c3');
  sky.addColorStop(1, '#166534');
  g.fillStyle = sky;
  g.fillRect(0, 0, PADDLE_WIDTH, PADDLE_HEIGHT);

  // Warm sun.
  const sun = g.createRadialGradient(PADDLE_WIDTH - 90, 85, 8, PADDLE_WIDTH - 90, 85, 110);
  sun.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
  sun.addColorStop(0.35, 'rgba(253, 224, 71, 0.38)');
  sun.addColorStop(1, 'rgba(253, 224, 71, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, PADDLE_WIDTH, 250);

  // Rolling distant hills.
  g.fillStyle = '#4ade80';
  g.beginPath();
  g.moveTo(0, PADDLE_HEIGHT - 160);
  g.quadraticCurveTo(PADDLE_WIDTH * 0.25, PADDLE_HEIGHT - 220, PADDLE_WIDTH * 0.55, PADDLE_HEIGHT - 170);
  g.quadraticCurveTo(PADDLE_WIDTH * 0.85, PADDLE_HEIGHT - 125, PADDLE_WIDTH, PADDLE_HEIGHT - 175);
  g.lineTo(PADDLE_WIDTH, PADDLE_HEIGHT);
  g.lineTo(0, PADDLE_HEIGHT);
  g.closePath();
  g.fill();

  // Orchard meadow floor.
  const meadow = g.createLinearGradient(0, PADDLE_HEIGHT - 140, 0, PADDLE_HEIGHT);
  meadow.addColorStop(0, '#22c55e');
  meadow.addColorStop(1, '#14532d');
  g.fillStyle = meadow;
  g.fillRect(0, PADDLE_HEIGHT - 140, PADDLE_WIDTH, 140);

  // Side orchard trees framing the playfield.
  for (const [tx, side] of [[24, 1], [PADDLE_WIDTH - 24, -1]] as const) {
    g.fillStyle = '#78350f';
    g.fillRect(tx - 10, 120, 20, PADDLE_HEIGHT - 220);
    for (const [cx, cy, r, col] of [
      [tx + side * 12, 95, 58, '#15803d'],
      [tx + side * 38, 130, 44, '#16a34a'],
      [tx - side * 4, 145, 42, '#22c55e'],
    ] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Wildflowers on grass.
  for (let i = 0; i < 14; i += 1) {
    const fx = 28 + ((i * 73) % (PADDLE_WIDTH - 56));
    const fy = PADDLE_HEIGHT - 36 + ((i * 19) % 26);
    g.fillStyle = i % 2 === 0 ? '#fde047' : '#f472b6';
    g.beginPath();
    g.arc(fx, fy, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  orchardCache = c;
  return c;
}

let arenaCache: HTMLCanvasElement | null = null;
function getBrickArenaBackdrop(): HTMLCanvasElement {
  if (arenaCache) return arenaCache;
  const c = document.createElement('canvas');
  c.width = PADDLE_WIDTH;
  c.height = PADDLE_HEIGHT;
  const g = c.getContext('2d');
  if (!g) return c;

  const bg = g.createLinearGradient(0, 0, 0, PADDLE_HEIGHT);
  bg.addColorStop(0, '#070b18');
  bg.addColorStop(0.55, '#131636');
  bg.addColorStop(1, '#090d1f');
  g.fillStyle = bg;
  g.fillRect(0, 0, PADDLE_WIDTH, PADDLE_HEIGHT);

  // Subtle cyber grid.
  g.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  g.lineWidth = 1;
  for (let x = 0; x <= PADDLE_WIDTH; x += 40) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, PADDLE_HEIGHT);
    g.stroke();
  }
  for (let y = 0; y <= PADDLE_HEIGHT; y += 40) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PADDLE_WIDTH, y);
    g.stroke();
  }

  // Recessed illuminated side boundaries.
  g.fillStyle = 'rgba(56, 189, 248, 0.28)';
  g.fillRect(2, 8, 4, PADDLE_HEIGHT - 16);
  g.fillStyle = 'rgba(139, 92, 246, 0.28)';
  g.fillRect(PADDLE_WIDTH - 6, 8, 4, PADDLE_HEIGHT - 16);
  arenaCache = c;
  return c;
}

function drawFruitItem(g: CanvasRenderingContext2D, kind: string, x: number, y: number, rot: number, now: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  if (kind === 'apple') {
    g.fillStyle = '#dc2626';
    g.beginPath();
    g.arc(0, 2, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.32)';
    g.beginPath();
    g.arc(-4, -3, 4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#78350f';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(2, -16);
    g.stroke();
    g.fillStyle = '#22c55e';
    g.beginPath();
    g.ellipse(6, -13, 5, 2.8, -0.4, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'banana') {
    g.strokeStyle = '#facc15';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(2, -2, 13, 0.35, 2.35);
    g.stroke();
    g.strokeStyle = '#fef08a';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(2, -2, 13, 0.55, 2.0);
    g.stroke();
  } else if (kind === 'cherry') {
    g.strokeStyle = '#15803d';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-6, 4);
    g.quadraticCurveTo(-2, -10, 2, -14);
    g.lineTo(7, 4);
    g.stroke();
    for (const cx of [-6, 7]) {
      g.fillStyle = '#be123c';
      g.beginPath();
      g.arc(cx, 6, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.beginPath();
      g.arc(cx - 2, 4, 2, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'golden') {
    const pulse = 1 + Math.sin(now * 0.01) * 0.1;
    g.scale(pulse, pulse);
    g.fillStyle = '#facc15';
    g.strokeStyle = '#fef08a';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 15 : 7;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else {
    // Bomb with brass fuse collar & spark.
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.arc(0, 2, 12, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#475569';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.beginPath();
    g.arc(-4, -3, 3.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d97706';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(0, -10);
    g.quadraticCurveTo(5, -16, 10, -14);
    g.stroke();
    g.fillStyle = Math.floor(now / 80) % 2 === 0 ? '#fde047' : '#f97316';
    g.beginPath();
    g.arc(10, -14, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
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

  useGameAudio(kind === 'fruit' ? 'fruit-catch' : 'brick-blitz', {
    paused,
    muted,
    musicAllowed: config.soundEffectsEnabled,
  });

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
    const sparks: Spark[] = [];
    const rings: Ring[] = [];
    const ballTrail: { x: number; y: number }[] = [];
    let catchAt = -1e9;
    let paddleHitAt = -1e9;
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

    let activePointerId: number | null = null;
    const clearPaddleInputs = () => {
      keys.left = false;
      keys.right = false;
      if (activePointerId !== null) {
        try {
          if (canvas.hasPointerCapture?.(activePointerId)) {
            canvas.releasePointerCapture(activePointerId);
          }
        } catch {
          // Ignore
        }
        activePointerId = null;
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (pausedRef.current || done) return;
      if (e.pointerType === 'touch' && activePointerId !== e.pointerId) return;
      steer(e.clientX);
    };
    const onDown = (e: PointerEvent) => {
      if (pausedRef.current || done) return;
      if (activePointerId !== null && activePointerId !== e.pointerId) return;
      activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore
      }
      e.preventDefault();
      steer(e.clientX);
    };
    const onUpOrCancel = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      clearPaddleInputs();
    };
    const onContextMenu = (e: Event) => e.preventDefault();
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
    const onBlur = () => clearPaddleInputs();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') clearPaddleInputs();
    };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUpOrCancel);
    canvas.addEventListener('pointercancel', onUpOrCancel);
    canvas.addEventListener('lostpointercapture', onUpOrCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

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
          catchAt = performance.now();
          pops.push({ x: c.x, y: c.y - 10, text: c.combo > 1 ? `+${c.earned} x${c.combo}` : `+${c.earned}`, color: c.kind === 'golden' ? '#fde047' : '#ffffff', age: 0 });
          const col = c.kind === 'golden' ? '#fde047' : c.kind === 'apple' ? '#f87171' : c.kind === 'banana' ? '#facc15' : '#fb7185';
          for (let k = 0; k < 6 && sparks.length < 60; k += 1) {
            const ang = (k / 6) * Math.PI * 2;
            sparks.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 2.4, vy: Math.sin(ang) * 2.4 - 1, color: col, age: 0, maxAge: 22 });
          }
          blip(
            sfx,
            mutedRef.current,
            vol,
            'fruit-catch',
            c.kind === 'golden' ? 'specialFruit' : c.combo > 1 ? 'comboChime' : 'basketCatch',
            Math.min(6, c.combo),
          );
        }
        if (e.bombHit || e.lifeLost) blip(sfx, mutedRef.current, vol, 'fruit-catch', 'hazardMiss');
      } else {
        const e = ev as ReturnType<BrickBlitzSim['step']>;
        for (const h of e.brickHit) {
          if (h.destroyed) {
            pops.push({ x: h.x, y: h.y, text: `+${h.earned}`, color: '#fde68a', age: 0 });
            rings.push({ x: h.x, y: h.y, color: '#38bdf8', age: 0 });
            for (let k = 0; k < 6 && sparks.length < 60; k += 1) {
              const ang = (k / 6) * Math.PI * 2;
              sparks.push({ x: h.x, y: h.y, vx: Math.cos(ang) * 2.6, vy: Math.sin(ang) * 2.6, color: '#fde047', age: 0, maxAge: 20 });
            }
          }
          blip(sfx, mutedRef.current, vol, 'brick-blitz', h.destroyed ? 'brickBreak' : 'wallBounce');
        }
        if (e.paddleHit) {
          paddleHitAt = performance.now();
          blip(sfx, mutedRef.current, vol, 'brick-blitz', 'paddleHit');
        }
        if (e.lostBall) blip(sfx, mutedRef.current, vol, 'brick-blitz', 'wallBounce');
        if (e.levelCleared) blip(sfx, mutedRef.current, vol, 'brick-blitz', 'levelClear');
      }
      if (sim.score !== lastScore) {
        lastScore = sim.score;
        onScoreRef.current?.(sim.score);
      }
      if (sim.over) finish();
    };

    const draw = (now: number) => {
      const g = ctx;
      if (kind === 'fruit') {
        g.drawImage(getOrchardBackdrop(), 0, 0, PADDLE_WIDTH, PADDLE_HEIGHT);
        // Drifting clouds.
        g.fillStyle = 'rgba(255,255,255,0.65)';
        for (const [cx0, cy0, sc] of [[80, 66, 1], [280, 108, 0.8]] as const) {
          const cx = ((cx0 + now * 0.012 * sc) % (PADDLE_WIDTH + 100)) - 50;
          g.beginPath();
          g.arc(cx, cy0, 14 * sc, 0, Math.PI * 2);
          g.arc(cx + 16 * sc, cy0 - 5 * sc, 18 * sc, 0, Math.PI * 2);
          g.arc(cx + 32 * sc, cy0, 13 * sc, 0, Math.PI * 2);
          g.fill();
        }
        const s = sim as FruitCatchSim;
        for (const it of s.items) {
          const rot = Math.sin(now * 0.004 + it.y * 0.02) * 0.22;
          drawFruitItem(g, it.kind, it.x, it.y, rot, now);
        }
        const w = (config as { basketWidth: number }).basketWidth;
        const bx = s.basketX - w / 2;
        const cAge = now - catchAt;
        const bounce = cAge >= 0 && cAge < 180 ? Math.sin((cAge / 180) * Math.PI) * 5 : 0;
        const by = FRUIT_BASKET_Y + bounce;
        // Ground contact shadow.
        g.fillStyle = 'rgba(0,0,0,0.32)';
        g.beginPath();
        g.ellipse(s.basketX, FRUIT_BASKET_Y + FRUIT_BASKET_H + 6, w * 0.48, 5, 0, 0, Math.PI * 2);
        g.fill();
        // Woven basket body, rim & handle.
        g.strokeStyle = '#92400e';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(s.basketX, by + 2, w * 0.34, Math.PI, 0);
        g.stroke();
        g.fillStyle = '#b45309';
        g.beginPath();
        g.roundRect(bx, by, w, FRUIT_BASKET_H, [4, 4, 14, 14]);
        g.fill();
        g.strokeStyle = '#fcd34d';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = '#d97706';
        g.fillRect(bx - 2, by - 2, w + 4, 6);
        g.strokeStyle = 'rgba(69,26,3,0.35)';
        g.lineWidth = 1.2;
        for (let x = bx + 12; x < bx + w - 6; x += 12) {
          g.beginPath();
          g.moveTo(x, by + 4);
          g.lineTo(x, by + FRUIT_BASKET_H - 3);
          g.stroke();
        }
      } else {
        g.drawImage(getBrickArenaBackdrop(), 0, 0, PADDLE_WIDTH, PADDLE_HEIGHT);
        const s = sim as BrickBlitzSim;
        for (const b of s.bricks) {
          const x = BRICK_LEFT + b.col * (BRICK_W + BRICK_GAP);
          const y = BRICK_TOP + b.row * (BRICK_H + BRICK_GAP);
          const col = ROW_COLORS[b.row % ROW_COLORS.length]!;
          g.globalAlpha = b.maxHp > 1 && b.hp < b.maxHp ? 0.65 : 1;
          g.fillStyle = col;
          g.beginPath();
          g.roundRect(x, y, BRICK_W, BRICK_H, 4);
          g.fill();
          // Beveled top crystal highlight & bottom shadow edge.
          g.fillStyle = 'rgba(255,255,255,0.34)';
          g.fillRect(x + 2, y + 1.5, BRICK_W - 4, 3);
          g.fillStyle = 'rgba(0,0,0,0.28)';
          g.fillRect(x + 2, y + BRICK_H - 4, BRICK_W - 4, 2.5);
          g.globalAlpha = 1;
          if (b.maxHp > 1) {
            g.strokeStyle = b.hp > 1 ? '#f8fafc' : 'rgba(255,255,255,0.45)';
            g.lineWidth = b.hp > 1 ? 2 : 1;
            g.beginPath();
            g.roundRect(x, y, BRICK_W, BRICK_H, 4);
            g.stroke();
          }
        }
        const pw = (config as { paddleWidth: number }).paddleWidth;
        const pFlash = now - paddleHitAt < 160;
        g.fillStyle = pFlash ? '#7dd3fc' : '#e2e8f0';
        g.beginPath();
        g.roundRect(s.paddleX - pw / 2, BRICK_PADDLE_Y, pw, BRICK_PADDLE_H, 7);
        g.fill();
        g.fillStyle = '#0284c7';
        g.fillRect(s.paddleX - pw * 0.25, BRICK_PADDLE_Y + 3, pw * 0.5, BRICK_PADDLE_H - 6);
        // Ball trail & glossy ball.
        if (!s.serving) {
          ballTrail.push({ x: s.bx, y: s.by });
          if (ballTrail.length > 7) ballTrail.shift();
        } else ballTrail.length = 0;
        const br = (config as { ballRadius: number }).ballRadius;
        for (let i = 0; i < ballTrail.length; i += 1) {
          const pt = ballTrail[i]!;
          g.fillStyle = `rgba(56, 189, 248, ${(i / ballTrail.length) * 0.28})`;
          g.beginPath();
          g.arc(pt.x, pt.y, br * (0.4 + (i / ballTrail.length) * 0.5), 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#38bdf8';
        g.beginPath();
        g.arc(s.bx, s.by, br, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.65)';
        g.beginPath();
        g.arc(s.bx - br * 0.3, s.by - br * 0.3, br * 0.32, 0, Math.PI * 2);
        g.fill();
        if (s.serving) {
          g.fillStyle = 'rgba(255,255,255,0.8)';
          g.font = 'bold 16px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText('Get ready…', PADDLE_WIDTH / 2, PADDLE_HEIGHT / 2 + 120);
        }
      }
      // Expanding brick rings & sparks.
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const rg = rings[i]!;
        rg.age += 1;
        const rt = rg.age / 18;
        g.strokeStyle = `rgba(56, 189, 248, ${1 - rt})`;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(rg.x, rg.y, 8 + rt * 22, 0, Math.PI * 2);
        g.stroke();
        if (rg.age >= 18) rings.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i]!;
        sp.age += 1;
        sp.x += sp.vx;
        sp.y += sp.vy;
        g.globalAlpha = Math.max(0, 1 - sp.age / sp.maxAge);
        g.fillStyle = sp.color;
        g.beginPath();
        g.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        if (sp.age >= sp.maxAge) sparks.splice(i, 1);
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
      draw(now);
    };
    raf = requestAnimationFrame(frame);
    void reducedMotion;

    return () => {
      cancelAnimationFrame(raf);
      clearPaddleInputs();
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUpOrCancel);
      canvas.removeEventListener('pointercancel', onUpOrCancel);
      canvas.removeEventListener('lostpointercapture', onUpOrCancel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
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
