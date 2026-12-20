import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playBrightSound } from './audio';

export function handleBrightFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, w: number, h: number): void {
  const sx = w * 0.5 + (fx.x ?? 0), sy = h * 0.52;
  playBrightSound(fx.kind, volume);
  if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.ring(sx, sy, '#22d3ee', 72, 3.5);
    fxEngine.burst(sx, sy, '#67e8f9', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#a5f3fc');
  } else if (fx.kind === 'score') {
    fxEngine.burst(sx, sy, '#fde047', 16, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
