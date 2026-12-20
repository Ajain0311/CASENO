import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playWinterSound } from './audio';

export function handleWinterFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const sx = fx.x ?? 480;
  const sy = fx.y ?? 200;
  playWinterSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.ring(sx, sy, '#38bdf8', 62, 3);
    fxEngine.burst(sx, sy, '#93c5fd', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy + 20, fx.text, '#bae6fd');
  } else if (fx.kind === 'score') {
    fxEngine.burst(sx, sy, '#fde047', 18, 210, 'spark');
    if (fx.text) fxEngine.pop(sx, sy + 20, fx.text, '#fef08a');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#e0f2fe', 10, 140, 'circle');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#fb7185', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 20, fx.text, '#fecaca');
  }
}
