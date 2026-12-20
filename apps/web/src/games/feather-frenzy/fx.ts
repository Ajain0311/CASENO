import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playFeatherSound } from './audio';

export function handleFeatherFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.45;
  playFeatherSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(10);
    fxEngine.burst(sx, sy, '#fde047', 26, 260, 'spark');
    fxEngine.ring(sx, sy, '#fb7185', 70, 3);
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.shake(7);
    fxEngine.flash('#fb7185', 0.18);
    fxEngine.burst(sx, sy, '#38bdf8', 20, 230, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 32, fx.text, '#bae6fd');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#f43f5e', 16, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.32);
    fxEngine.burst(sx, sy, '#f87171', 22, 230, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
