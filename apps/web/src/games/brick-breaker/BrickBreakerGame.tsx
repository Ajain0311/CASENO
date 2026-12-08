import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  generateBrickLevelBricks,
  sanitizeBrickBreakerConfig,
} from '@caseno/shared/gaming/brick-breaker';
import { Button } from '@/components/ui/button';
import type { GameEngineProps } from '../core/types';
import { gameSounds } from '../shared/sound';

const WORLD_W = 480;
const WORLD_H = 340;
const PADDLE_H = 12;
const BALL_R = 7;

interface ActiveBrick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
}

function buildWorldBricks(
  layout: ReturnType<typeof sanitizeBrickBreakerConfig>['brickLayout'],
  levelIndex: number,
): ActiveBrick[] {
  const templates = generateBrickLevelBricks(layout, levelIndex);
  const cols = 8;
  const padX = 16;
  const gap = 6;
  const brickW = (WORLD_W - padX * 2 - gap * (cols - 1)) / cols;
  const brickH = 18;
  return templates.map((t) => ({
    x: padX + t.col * (brickW + gap),
    y: 36 + t.row * (brickH + gap),
    w: brickW,
    h: brickH,
    hp: t.hp,
  }));
}

export default function BrickBreakerGame({
  difficulty,
  configSnapshot,
  paused,
  muted,
  onScoreChange,
  onComplete,
}: GameEngineProps) {
  const config = useMemo(
    () => sanitizeBrickBreakerConfig(configSnapshot, difficulty),
    [configSnapshot, difficulty],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paddleXRef = useRef((WORLD_W - config.paddleWidth) / 2);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const ballRef = useRef({ x: WORLD_W / 2, y: WORLD_H - 44, vx: 180, vy: -240 });
  const bricksRef = useRef<ActiveBrick[]>(buildWorldBricks(config.brickLayout, 0));
  const levelRef = useRef(0);
  const livesRef = useRef(config.lives);
  const scoreRef = useRef(0);
  const bricksBrokenRef = useRef(0);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);

  const [hudLives, setHudLives] = useState(config.lives);
  const [hudLevel, setHudLevel] = useState(1);
  const [endNote, setEndNote] = useState<string | null>(null);

  const resetBall = useCallback(() => {
    const speed = config.ballSpeed;
    ballRef.current = {
      x: paddleXRef.current + config.paddleWidth / 2,
      y: WORLD_H - 44,
      vx: speed * 0.58,
      vy: -speed * 0.81,
    };
  }, [config.ballSpeed, config.paddleWidth]);

  const resetGame = useCallback(() => {
    paddleXRef.current = (WORLD_W - config.paddleWidth) / 2;
    levelRef.current = 0;
    livesRef.current = config.lives;
    scoreRef.current = 0;
    bricksBrokenRef.current = 0;
    elapsedRef.current = 0;
    endedRef.current = false;
    bricksRef.current = buildWorldBricks(config.brickLayout, 0);
    resetBall();
    setHudLives(config.lives);
    setHudLevel(1);
    setEndNote(null);
    onScoreChange(0);
  }, [config, resetBall, onScoreChange]);

  useEffect(() => {
    resetGame();
  }, [resetGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (paused || endedRef.current) return;
    const id = window.setInterval(() => {
      elapsedRef.current += 1;
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, WORLD_W, WORLD_H);

      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      for (const b of bricksRef.current) {
        if (b.hp <= 0) continue;
        ctx.fillStyle = b.hp > 1 ? '#f59e0b' : '#4f46e5';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }

      // Paddle
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(paddleXRef.current, WORLD_H - 26, config.paddleWidth, PADDLE_H);

      // Ball
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ballRef.current.x, ballRef.current.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      if (!paused && !endedRef.current) {
        const paddleSpeed = 360;
        if (keysRef.current.left) {
          paddleXRef.current = Math.max(0, paddleXRef.current - paddleSpeed * dt);
        }
        if (keysRef.current.right) {
          paddleXRef.current = Math.min(
            WORLD_W - config.paddleWidth,
            paddleXRef.current + paddleSpeed * dt,
          );
        }

        const ball = ballRef.current;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        if (ball.x - BALL_R < 0) {
          ball.x = BALL_R;
          ball.vx = Math.abs(ball.vx);
        } else if (ball.x + BALL_R > WORLD_W) {
          ball.x = WORLD_W - BALL_R;
          ball.vx = -Math.abs(ball.vx);
        }
        if (ball.y - BALL_R < 0) {
          ball.y = BALL_R;
          ball.vy = Math.abs(ball.vy);
        }

        // Paddle bounce
        const paddleY = WORLD_H - 26;
        if (
          ball.vy > 0 &&
          ball.y + BALL_R >= paddleY &&
          ball.y - BALL_R <= paddleY + PADDLE_H &&
          ball.x >= paddleXRef.current - 4 &&
          ball.x <= paddleXRef.current + config.paddleWidth + 4
        ) {
          const hitRatio =
            (ball.x - (paddleXRef.current + config.paddleWidth / 2)) /
            (config.paddleWidth / 2);
          const angle = hitRatio * (Math.PI / 3);
          const speed = Math.hypot(ball.vx, ball.vy);
          ball.vx = speed * Math.sin(angle);
          ball.vy = -Math.abs(speed * Math.cos(angle));
          ball.y = paddleY - BALL_R;
          gameSounds.click(muted);
        }

        // Brick collisions
        for (const b of bricksRef.current) {
          if (b.hp <= 0) continue;
          if (
            ball.x + BALL_R > b.x &&
            ball.x - BALL_R < b.x + b.w &&
            ball.y + BALL_R > b.y &&
            ball.y - BALL_R < b.y + b.h
          ) {
            b.hp -= 1;
            ball.vy = -ball.vy;
            if (b.hp <= 0) {
              bricksBrokenRef.current += 1;
              scoreRef.current += 50;
            } else {
              scoreRef.current += 25;
            }
            onScoreChange(scoreRef.current);
            gameSounds.score(muted);
            break;
          }
        }

        // Check level clear
        const remaining = bricksRef.current.some((b) => b.hp > 0);
        if (!remaining) {
          const clearedLevels = levelRef.current + 1;
          scoreRef.current += 250;
          onScoreChange(scoreRef.current);
          if (clearedLevels >= config.levelCount) {
            endedRef.current = true;
            scoreRef.current += livesRef.current * 100;
            onScoreChange(scoreRef.current);
            gameSounds.win(muted);
            setEndNote('All levels cleared!');
            onComplete({
              bricksBroken: bricksBrokenRef.current,
              levelsCleared: clearedLevels,
              livesRemaining: livesRef.current,
              reportedScore: scoreRef.current,
              elapsedSeconds: elapsedRef.current,
              endReason: 'VICTORY',
            });
          } else {
            levelRef.current = clearedLevels;
            setHudLevel(clearedLevels + 1);
            bricksRef.current = buildWorldBricks(config.brickLayout, clearedLevels);
            resetBall();
            gameSounds.match(muted);
          }
        }

        // Ball missed bottom
        if (ball.y - BALL_R > WORLD_H) {
          livesRef.current -= 1;
          setHudLives(Math.max(0, livesRef.current));
          if (livesRef.current <= 0) {
            endedRef.current = true;
            gameSounds.gameOver(muted);
            setEndNote('Out of lives!');
            onComplete({
              bricksBroken: bricksBrokenRef.current,
              levelsCleared: levelRef.current,
              livesRemaining: 0,
              reportedScore: scoreRef.current,
              elapsedSeconds: elapsedRef.current,
              endReason: 'OUT_OF_LIVES',
            });
          } else {
            resetBall();
          }
        }
      }

      draw();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, config, muted, onScoreChange, onComplete, resetBall]);

  const movePaddleToClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || paused || endedRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = WORLD_W / Math.max(1, rect.width);
    const targetX = (clientX - rect.left) * scaleX - config.paddleWidth / 2;
    paddleXRef.current = Math.max(0, Math.min(WORLD_W - config.paddleWidth, targetX));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Level:{' '}
            <strong className="font-mono text-[var(--text-primary)]">
              {hudLevel}/{config.levelCount}
            </strong>
          </span>
          <span>
            Lives: <strong className="font-mono text-[var(--status-danger)]">{hudLives}</strong>
          </span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={resetGame}>
          <RotateCcw className="h-3.5 w-3.5" />
          Restart Levels
        </Button>
      </div>

      {endNote && (
        <div className="rounded-[var(--radius-md)] border border-[var(--player-border-glow)] bg-[var(--player-surface-hero)] px-3 py-1.5 text-center text-xs font-medium text-[var(--text-primary)]">
          {endNote}
        </div>
      )}

      <div className="mx-auto max-w-[480px]">
        <canvas
          ref={canvasRef}
          width={WORLD_W}
          height={WORLD_H}
          onMouseMove={(e) => movePaddleToClientX(e.clientX)}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (t) movePaddleToClientX(t.clientX);
          }}
          className="h-auto w-full touch-none rounded-[var(--radius-md)] border border-[var(--border-subtle)]"
        />
        <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
          Move paddle with ←/→ arrows, A/D keys, pointer hover, or touch drag.
        </p>
      </div>
    </div>
  );
}
