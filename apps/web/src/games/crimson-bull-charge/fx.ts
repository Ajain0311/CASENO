import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playBullSound } from './audio';

export function handleBullFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.55;
  playBullSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(11);
    fxEngine.burst(sx, sy, '#fb923c', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.shake(9);
    fxEngine.flash('#fde047', 0.22);
    fxEngine.burst(sx, sy, '#fde047', 26, 280, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 38, fx.text, '#fde047');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#fbbf24', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 24, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
