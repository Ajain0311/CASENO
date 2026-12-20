import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playRiverSound } from './audio';

export function handleRiverFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.56;
  playRiverSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.ring(sx, sy, '#38bdf8', 60, 3);
    fxEngine.burst(sx, sy, '#fde047', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.flash('#fde047', 0.2);
    fxEngine.burst(sx, sy, '#fde047', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 32, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#38bdf8', 15, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#bae6fd');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
