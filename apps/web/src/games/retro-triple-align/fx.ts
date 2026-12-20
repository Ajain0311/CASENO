import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playRetroAlignSound } from './audio';

export function handleRetroAlignFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playRetroAlignSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear' || fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.burst(x, y, '#ec4899', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#f9a8d4');
  } else if (fx.kind === 'score') {
    fxEngine.burst(x, y, '#22d3ee', 14, 170, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#a5f3fc');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 28, fx.text, '#fecaca');
  }
}
