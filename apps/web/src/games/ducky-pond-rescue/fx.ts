import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playDuckySound } from './audio';

export function handleDuckyFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playDuckySound(fx.kind, volume);

  if (fx.kind === 'score') {
    fxEngine.ring(sx, sy, '#fde047', 58, 3);
    fxEngine.burst(sx, sy, '#facc15', 18, 210, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.ring(sx, sy, '#38bdf8', 110, 4);
    fxEngine.burst(sx, sy, '#7dd3fc', 20, 230, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#bae6fd');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
