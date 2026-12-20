import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playWingSound } from './audio';

export function handleWingFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.5;
  playWingSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(10);
    fxEngine.burst(sx, sy, '#fb923c', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fde047');
  } else if (fx.kind === 'power') {
    fxEngine.flash('#38bdf8', 0.2);
    fxEngine.burst(sx, sy, '#7dd3fc', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#bae6fd');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#fbbf24', 12, 160, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 20, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.32);
    fxEngine.burst(sx, sy, '#f87171', 20, 220, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
