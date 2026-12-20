import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playTrackerSound } from './audio';

export function handleTrackerFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playTrackerSound(fx.kind, volume);

  if (fx.kind === 'score') {
    fxEngine.ring(sx, sy, '#4ade80', 54, 3);
    fxEngine.burst(sx, sy, '#86efac', 18, 210, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#bbf7d0');
  } else if (fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.burst(sx, sy, '#38bdf8', 22, 230, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#bae6fd');
  } else if (fx.kind === 'power') {
    fxEngine.burst(sx, sy, '#fde047', 16, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#a5f3fc', 8, 120, 'circle');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
