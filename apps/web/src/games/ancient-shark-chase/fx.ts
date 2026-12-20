import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSharkSound } from './audio';

export function handleSharkFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.55;
  playSharkSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(12);
    fxEngine.burst(sx, sy, '#fb923c', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fde047');
  } else if (fx.kind === 'power') {
    fxEngine.shake(9);
    fxEngine.flash('#ef4444', 0.22);
    fxEngine.burst(sx, sy, '#f87171', 26, 280, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 34, fx.text, '#fecaca');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#38bdf8', 15, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
