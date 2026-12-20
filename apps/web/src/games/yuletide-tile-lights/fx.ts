import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playYuleSound } from './audio';

export function handleYuleFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playYuleSound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.flash('#fde047', 0.22);
    fxEngine.ring(sx, sy, '#fde047', 95, 4);
    fxEngine.burst(sx, sy, '#facc15', 26, 250, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.burst(sx, sy, '#fb923c', 16, 200, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 22, fx.text, '#fed7aa');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#7dd3fc', 8, 120, 'circle');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#38bdf8', 0.35);
    fxEngine.burst(sx, sy, '#bae6fd', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#e0f2fe');
  }
}
