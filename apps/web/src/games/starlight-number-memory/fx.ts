import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playBladeSound } from './audio';

export function handleBladeFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playBladeSound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(7);
    fxEngine.ring(sx, sy, '#fde047', 68, 3.5);
    fxEngine.burst(sx, sy, '#facc15', 22, 230, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'score') {
    fxEngine.burst(sx, sy, '#c084fc', 16, 190, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 22, fx.text, '#f3e8ff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.36);
    fxEngine.burst(sx, sy, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
