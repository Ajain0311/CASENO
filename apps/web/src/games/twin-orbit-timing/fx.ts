import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playTwinSound } from './audio';

export function handleTwinFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playTwinSound(fx.kind, volume);
  if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.ring(sx, sy, '#38bdf8', 90, 4);
    fxEngine.burst(sx, sy, '#7dd3fc', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#bae6fd');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#38bdf8', 16, 200, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#e0f2fe');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
