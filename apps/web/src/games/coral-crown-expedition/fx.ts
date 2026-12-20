import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playCoralSound } from './audio';

export function handleCoralFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.52;
  playCoralSound(fx.kind, volume);

  if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.ring(sx, sy, '#22d3ee', 80, 3.5);
    fxEngine.burst(sx, sy, '#67e8f9', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#a5f3fc');
  } else if (fx.kind === 'score' || fx.kind === 'clear') {
    fxEngine.burst(sx, sy, '#facc15', 16, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
