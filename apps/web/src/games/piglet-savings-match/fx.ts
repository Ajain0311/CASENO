import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playPigletSavingsSound } from './audio';

export function handlePigletSavingsFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playPigletSavingsSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear') {
    fxEngine.shake(9);
    fxEngine.burst(x, y, '#facc15', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fde047');
  } else if (fx.kind === 'score') {
    fxEngine.burst(x, y, '#4ade80', 14, 175, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bbf7d0');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.36);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fecaca');
  }
}
