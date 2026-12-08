import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';
import { createSeededRng } from '@caseno/shared/gaming';
import {
  computeSnakeStepIntervalMs,
  generateSnakeObstacles,
  sanitizeSnakeConfig,
  type GridPoint,
} from '@caseno/shared/gaming/snake';
import { Button } from '@/components/ui/button';
import type { GameEngineProps } from '../core/types';
import { gameSounds } from '../shared/sound';

type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const OPPOSITE: Record<Dir, Dir> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

export default function SnakeGame({
  seed,
  difficulty,
  configSnapshot,
  paused,
  muted,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const config = useMemo(
    () => sanitizeSnakeConfig(configSnapshot, difficulty),
    [configSnapshot, difficulty],
  );

  const center = useMemo(
    () => ({
      x: Math.floor(config.gridWidth / 2),
      y: Math.floor(config.gridHeight / 2),
    }),
    [config.gridWidth, config.gridHeight],
  );

  const obstacles = useMemo(
    () => generateSnakeObstacles(seed, config, center),
    [seed, config, center],
  );
  const obstacleKeys = useMemo(
    () => new Set(obstacles.map((o) => `${o.x},${o.y}`)),
    [obstacles],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rngRef = useRef(createSeededRng(`${seed}:snake-food`));
  const snakeRef = useRef<GridPoint[]>([]);
  const dirRef = useRef<Dir>('RIGHT');
  const nextDirRef = useRef<Dir>('RIGHT');
  const foodRef = useRef<GridPoint>({ x: 3, y: 3 });
  const foodsEatenRef = useRef(0);
  const ticksRef = useRef(0);
  const scoreRef = useRef(0);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [hudScore, setHudScore] = useState(0);
  const [hudFoods, setHudFoods] = useState(0);
  const [gameOverText, setGameOverText] = useState<string | null>(null);

  const spawnFood = useCallback(
    (snake: readonly GridPoint[]): GridPoint => {
      const occupied = new Set([
        ...snake.map((s) => `${s.x},${s.y}`),
        ...obstacleKeys,
      ]);
      const free: GridPoint[] = [];
      for (let x = 0; x < config.gridWidth; x += 1) {
        for (let y = 0; y < config.gridHeight; y += 1) {
          if (!occupied.has(`${x},${y}`)) free.push({ x, y });
        }
      }
      if (free.length === 0) return { x: 0, y: 0 };
      const idx = Math.floor(rngRef.current() * free.length);
      return free[idx]!;
    },
    [config.gridWidth, config.gridHeight, obstacleKeys],
  );

  const initGame = useCallback(() => {
    rngRef.current = createSeededRng(`${seed}:snake-food`);
    const initialSnake: GridPoint[] = [
      { x: center.x, y: center.y },
      { x: center.x - 1, y: center.y },
      { x: center.x - 2, y: center.y },
    ];
    snakeRef.current = initialSnake;
    dirRef.current = 'RIGHT';
    nextDirRef.current = 'RIGHT';
    foodRef.current = spawnFood(initialSnake);
    foodsEatenRef.current = 0;
    ticksRef.current = 0;
    scoreRef.current = 0;
    elapsedRef.current = 0;
    endedRef.current = false;
    setHudScore(0);
    setHudFoods(0);
    setGameOverText(null);
    onScoreChange(0);
  }, [seed, center, spawnFood, onScoreChange]);

  useEffect(() => {
    initGame();
  }, [initGame]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = Math.min(480, canvas.parentElement?.clientWidth ?? 420);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cellW = size / config.gridWidth;
    const cellH = size / config.gridHeight;

    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= config.gridWidth; x += 1) {
      ctx.beginPath();
      ctx.moveTo(x * cellW, 0);
      ctx.lineTo(x * cellW, size);
      ctx.stroke();
    }
    for (let y = 0; y <= config.gridHeight; y += 1) {
      ctx.beginPath();
      ctx.moveTo(0, y * cellH);
      ctx.lineTo(size, y * cellH);
      ctx.stroke();
    }

    // Obstacles
    ctx.fillStyle = '#f97316';
    for (const obs of obstacles) {
      ctx.fillRect(obs.x * cellW + 1, obs.y * cellH + 1, cellW - 2, cellH - 2);
    }

    // Food
    const food = foodRef.current;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(
      (food.x + 0.5) * cellW,
      (food.y + 0.5) * cellH,
      Math.max(4, Math.min(cellW, cellH) * 0.36),
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Snake
    snakeRef.current.forEach((seg, idx) => {
      ctx.fillStyle = idx === 0 ? '#6366f1' : '#818cf8';
      ctx.fillRect(seg.x * cellW + 1, seg.y * cellH + 1, cellW - 2, cellH - 2);
    });
  }, [config.gridWidth, config.gridHeight, obstacles]);

  const queueDirection = useCallback((d: Dir) => {
    if (OPPOSITE[dirRef.current] === d) return;
    nextDirRef.current = d;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || endedRef.current) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        queueDirection('UP');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        queueDirection('DOWN');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        queueDirection('LEFT');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        queueDirection('RIGHT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, queueDirection]);

  useEffect(() => {
    if (paused || endedRef.current) return;
    const id = window.setInterval(() => {
      elapsedRef.current += 1;
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  useEffect(() => {
    drawCanvas();
    if (paused || endedRef.current) return;

    let timerId: number;
    const step = () => {
      if (endedRef.current) return;
      dirRef.current = nextDirRef.current;
      const head = snakeRef.current[0]!;
      const nextHead: GridPoint = {
        x:
          head.x +
          (dirRef.current === 'LEFT' ? -1 : dirRef.current === 'RIGHT' ? 1 : 0),
        y:
          head.y +
          (dirRef.current === 'UP' ? -1 : dirRef.current === 'DOWN' ? 1 : 0),
      };

      let collisionReason: 'WALL' | 'SELF' | 'OBSTACLE' | null = null;
      if (
        nextHead.x < 0 ||
        nextHead.x >= config.gridWidth ||
        nextHead.y < 0 ||
        nextHead.y >= config.gridHeight
      ) {
        collisionReason = 'WALL';
      } else if (obstacleKeys.has(`${nextHead.x},${nextHead.y}`)) {
        collisionReason = 'OBSTACLE';
      } else if (
        snakeRef.current.some((s) => s.x === nextHead.x && s.y === nextHead.y)
      ) {
        collisionReason = 'SELF';
      }

      if (collisionReason) {
        endedRef.current = true;
        gameSounds.gameOver(muted);
        setGameOverText(`Run ended (${collisionReason.toLowerCase()}).`);
        onComplete({
          foodsEaten: foodsEatenRef.current,
          maxLength: snakeRef.current.length,
          ticksSurvived: ticksRef.current,
          reportedScore: scoreRef.current,
          elapsedSeconds: elapsedRef.current,
          endReason: collisionReason,
        });
        drawCanvas();
        return;
      }

      ticksRef.current += 1;
      const ateFood =
        nextHead.x === foodRef.current.x && nextHead.y === foodRef.current.y;
      const nextSnake = [nextHead, ...snakeRef.current];
      if (!ateFood) {
        nextSnake.pop();
      } else {
        foodsEatenRef.current += 1;
        gameSounds.score(muted);
        foodRef.current = spawnFood(nextSnake);
      }

      snakeRef.current = nextSnake;
      const ptsPerFood = config.obstaclesEnabled ? 15 : 10;
      const nextScore =
        foodsEatenRef.current * ptsPerFood + Math.floor(ticksRef.current / 5);
      scoreRef.current = nextScore;
      setHudFoods(foodsEatenRef.current);
      setHudScore(nextScore);
      onScoreChange(nextScore);
      drawCanvas();

      const interval = computeSnakeStepIntervalMs(foodsEatenRef.current, config);
      timerId = window.setTimeout(step, interval);
    };

    const startInterval = computeSnakeStepIntervalMs(foodsEatenRef.current, config);
    timerId = window.setTimeout(step, startInterval);
    return () => window.clearTimeout(timerId);
  }, [
    paused,
    config,
    obstacleKeys,
    muted,
    spawnFood,
    onScoreChange,
    onComplete,
    drawCanvas,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Foods: <strong className="font-mono text-[var(--text-primary)]">{hudFoods}</strong>
          </span>
          <span>
            Score: <strong className="font-mono text-[var(--text-primary)]">{hudScore}</strong>
          </span>
          <span>
            Grid:{' '}
            <strong className="font-mono text-[var(--text-primary)]">
              {config.gridWidth}×{config.gridHeight}
            </strong>
          </span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={initGame}>
          <RotateCcw className="h-3.5 w-3.5" />
          Restart Arena
        </Button>
      </div>

      {gameOverText && (
        <div className="rounded-[var(--radius-md)] border border-[var(--status-warning)] bg-[var(--status-warning-bg)]/20 px-3 py-1.5 text-center text-xs font-medium text-[var(--text-primary)]">
          {gameOverText}
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[480px] flex-col items-center">
        <canvas
          ref={canvasRef}
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            const t = e.changedTouches[0];
            touchStartRef.current = null;
            if (!start || !t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
            if (Math.abs(dx) > Math.abs(dy)) queueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
            else queueDirection(dy > 0 ? 'DOWN' : 'UP');
          }}
          className="touch-none rounded-[var(--radius-md)] border border-[var(--border-subtle)]"
        />

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div />
          <Button type="button" variant="outline" size="sm" aria-label="Steer up" onClick={() => queueDirection('UP')} disabled={paused}>
            <ArrowUp className="h-4 w-4" />
          </Button>
          <div />
          <Button type="button" variant="outline" size="sm" aria-label="Steer left" onClick={() => queueDirection('LEFT')} disabled={paused}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="sm" aria-label="Steer down" onClick={() => queueDirection('DOWN')} disabled={paused}>
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="sm" aria-label="Steer right" onClick={() => queueDirection('RIGHT')} disabled={paused}>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
