import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playVelocitySound } from './audio';

export function handleVelocityFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playVelocitySound(fx.kind, volume);

  if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.ring(sx, sy, '#38bdf8', 90, 4);
    fxEngine.burst(sx, sy, '#818cf8', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#a5f3fc');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#818cf8', 16, 200, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#e0e7ff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
