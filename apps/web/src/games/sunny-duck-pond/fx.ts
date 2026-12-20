import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSunnySound } from './audio';

export function handleSunnyFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playSunnySound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.ring(sx, sy, '#fde047', 80, 4);
    fxEngine.burst(sx, sy, '#facc15', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'score') {
    fxEngine.ring(sx, sy, '#fbbf24', 44, 3);
    fxEngine.burst(sx, sy, '#fde047', 16, 200, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 22, fx.text, '#fef08a');
  } else if (fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#4ade80', 12, 160, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 20, fx.text, '#bbf7d0');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#bae6fd', 8, 130, 'circle');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
