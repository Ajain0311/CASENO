import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playConstellSound } from './audio';

export function handleConstellFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playConstellSound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(9);
    fxEngine.ring(sx, sy, '#fde047', 85, 4);
    fxEngine.burst(sx, sy, '#38bdf8', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.ring(sx, sy, '#818cf8', 120, 4);
    fxEngine.burst(sx, sy, '#a5f3fc', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#bae6fd');
  } else if (fx.kind === 'score') {
    fxEngine.burst(sx, sy, '#7dd3fc', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 22, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
