import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playQilinSound } from './audio';

export function handleQilinFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.5;
  playQilinSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(10);
    fxEngine.flash('#fde047', 0.22);
    fxEngine.burst(sx, sy, '#fde047', 24, 260, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.burst(sx, sy, '#5eead4', 20, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#a7f3d0');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#c084fc', 12, 170, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 20, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#f43f5e', 0.3);
    fxEngine.burst(sx, sy, '#fda4af', 22, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecdd3');
  }
}
